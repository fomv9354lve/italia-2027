# Road to 9.0 · s_vuelta7c (pantalla). Asistente: A4 (la respuesta y su línea «De la app» a la vista), A5, A6, A9 (zoom 200 %); Reservas: R2 (nota de la casilla manual).
# Modelo siempre simulado (ninguna petición real). Correr: BASE=http://localhost:8855 nice -n 15 python3 scripts/prueba_p9_vuelta7c.py   (TABLA=1 imprime la tabla de A4; SOLO=a4|a5a6|a9|r2)
import os, re, json, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8855'); SOLO = os.environ.get('SOLO', '')
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ok', n)
    else: fallas += 1; print('  FALLA', n, '|', str(extra)[:500])
RESP = {'respuesta': 'OK', 'cambios': []}
def servidor(route):
    route.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(RESP))
def nuevo(b, w, h, idioma='es', yo='', limpiar=True):
    c = b.new_context(viewport={'width': w, 'height': h}, service_workers='block')
    c.add_init_script(f"if(!sessionStorage.getItem('v7c')){{ {'localStorage.clear();' if limpiar else ''} sessionStorage.setItem('v7c','1'); }} localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1';")
    pg = c.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)[:200]))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.route(re.compile(r'.*/functions/v1/agente/chat.*'), servidor)
    pg.goto(f'{BASE}/web/?demo&asistente=red&piel=memphis' + yo); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(700)
    return c, pg
def abrir(pg): pg.click('#h-as'); pg.wait_for_selector('#as-t', timeout=8000)
def preguntar(pg, t):
    pg.fill('#as-t', t); pg.click('#as-ir'); pg.wait_for_selector('#as-ir:not([disabled])', timeout=15000); pg.wait_for_timeout(200)
CAMBIOS = [{'tabla': 'plan', 'd': 6, 'h': '20:30', 'quien': 'ambos', 'txt': 'Cena de prueba', 'lugar': 'Trattoria', 'dur_min': 90},
           {'tabla': 'tareas', 'txt': 'Llamar al hotel', 'quien': 'osv', 'fecha': None}]
CORTA = {'es': 'Claro. El jueves tienes la cena a las 21:00 y la visita a las 10:00.', 'en': 'Sure. On Thursday you have dinner at 9pm and the visit at 10am.'}
def larga(idioma, n):
    base = ('Aquí va una respuesta larga con varios detalles del viaje para probar el desplazamiento del diálogo. ' if idioma == 'es' else 'Here is a long answer with several trip details to test how the dialog scrolls. ')
    return (f'{n}. ' + base * 12)[:900]
MIDE = """() => {
  const d = document.getElementById('dlg'), r = document.getElementById('as-r'); if (!d || !r) return { err: 'sin dialogo' };
  const lins = [...r.querySelectorAll('.as-estado')], lin = lins[lins.length - 1]; if (!lin) return { err: 'sin linea' };
  const dr = d.getBoundingClientRect(), top = Math.max(0, dr.top + d.clientTop), bot = Math.min(innerHeight, dr.top + d.clientTop + d.clientHeight);
  const lr = lin.getBoundingClientRect(), resp = r.querySelector('.as-resp'), rr = resp ? resp.getBoundingClientRect() : null;
  const dentro = lr.top >= top - 0.5 && lr.bottom <= bot + 0.5;
  const tapa = [[lr.left + 3, lr.top + 2], [lr.left + lr.width / 2, lr.top + lr.height / 2], [lr.right - 3, lr.bottom - 2]].some(([x, y]) => { const e = document.elementFromPoint(x, y); return !(e && lin.contains(e)); });
  const inicio = rr ? (rr.top >= top - 0.5 && rr.top < bot) : null;
  // el inicio es alcanzable: al subir el diálogo hasta su principio, el inicio de la respuesta cae dentro de lo visible
  const ant = d.scrollTop, base0 = dr.top + d.clientTop; const pos0 = rr.top - base0 + ant; d.scrollTop = Math.max(0, pos0 - 10);
  const rr0 = resp.getBoundingClientRect(), dr0 = d.getBoundingClientRect(); const alc = rr0.top >= dr0.top + d.clientTop - 0.5 && rr0.top < dr0.top + d.clientTop + d.clientHeight; d.scrollTop = ant;
  const vivas = d.querySelectorAll('[aria-live]:not([aria-live=off]), [role=status]').length;
  return { dentro, tapa, inicio, alcanzable: alc, vivas, linTop: Math.round(lr.top), linBot: Math.round(lr.bottom), visTop: Math.round(top), visBot: Math.round(bot), alto: Math.round(bot - top), textoLinea: lin.innerText.slice(0, 80) };
}"""
TAM = [(360, 740), (390, 844), (320, 568)]

def medir_a4(b):
    filas = []   # (tamaño, teclado, idioma, largo, props, turno, resultado)
    for (w, h) in TAM:
        for teclado in (False, True):
            hh = round(h * 0.55) if teclado else h
            for idioma in ('es', 'en'):
                for largo in ('corta', 'larga'):
                    for props in (0, 1, 2):
                        if teclado and (props == 1 or idioma == 'en' and largo == 'corta'): continue   # el teclado se mide con 0 y 2 propuestas y con las dos longitudes en es, y larga en en
                        c, pg = nuevo(b, w, hh, idioma)
                        abrir(pg)
                        for turno in range(1, 7):
                            RESP.update(respuesta=(CORTA[idioma] if largo == 'corta' else larga(idioma, turno)), cambios=CAMBIOS[:props])
                            preguntar(pg, f'Pregunta {turno}' if idioma == 'es' else f'Question {turno}')
                            pg.wait_for_timeout(120)
                            m = pg.evaluate(MIDE); filas.append(((w, h), teclado, idioma, largo, props, turno, m))
                        c.close()
    return filas

def resumen(filas, titulo):
    print(f'\n== {titulo}')
    print('tamano  teclado  turno  corta(ok/total)  larga(ok/total)   [ok = linea entera dentro de lo visible y sin que la tape nada]')
    for (w, h) in TAM:
        for teclado in (False, True):
            for turno in range(1, 7):
                celdas = []
                for largo in ('corta', 'larga'):
                    fs = [f for f in filas if f[0] == (w, h) and f[1] == teclado and f[3] == largo and f[5] == turno]
                    buenas = [f for f in fs if f[6].get('dentro') and not f[6].get('tapa')]
                    celdas.append(f'{len(buenas)}/{len(fs)}')
                print(f'{w}x{h}  {"si" if teclado else "no"}      {turno}      {celdas[0]:>8}        {celdas[1]:>8}')

with sync_playwright() as pw:
    b = pw.chromium.launch()
    if SOLO in ('', 'a4'):
        filas = medir_a4(b)
        if os.environ.get('TABLA') == '1': resumen(filas, 'A4 · linea «De la app» entera y a la vista, por tamaño, teclado, turno y largo (todas las propuestas, es y en)')
        malas = [f for f in filas if not (f[6].get('dentro') and not f[6].get('tapa'))]
        ok(f'A4 la línea «De la app» de CADA respuesta (turnos 1 a 6, corta y de 900 caracteres, 0/1/2 propuestas, 3 tamaños, es y en, con y sin teclado) queda entera dentro de lo visible y sin que nada la tape: {len(filas) - len(malas)} de {len(filas)}', not malas, malas[:3])
        sin_inicio = [f for f in filas if not f[6].get('alcanzable')]
        ok('A4 el inicio de cada respuesta es alcanzable desplazando hacia arriba', not sin_inicio, sin_inicio[:2])
        # si la respuesta cabe junto con su línea, el inicio también se ve
        cabe = [f for f in filas if f[6].get('inicio') is False and f[6]['linBot'] - f[6]['linTop'] < f[6]['alto'] and f[3] == 'corta' and f[4] == 0]
        ok('A4 una respuesta corta sin propuestas se ve completa (inicio y línea)', not cabe, cabe[:2])
        vivas = [f for f in filas if f[4] == 0 and f[6].get('vivas') != 1]
        ok('A4 una sola zona que anuncia la respuesta (no se duplicó la zona cortés)', not vivas, vivas[:2])
        errs = []
    # ---- A4 · foco y zona cortés
    if SOLO in ('', 'a4x', 'resto'):
        c, pg = nuevo(b, 360, 740); abrir(pg)
        RESP.update(respuesta=CORTA['es'], cambios=[])
        pg.fill('#as-t', 'Hola'); pg.focus('#as-t'); pg.evaluate("() => document.getElementById('as-ir').click()"); pg.wait_for_selector('#as-ir:not([disabled])', timeout=15000); pg.wait_for_timeout(300)
        ok('A4 no se roba el foco: quien escribe con teclado físico sigue en el campo de texto después de la respuesta', pg.evaluate("() => document.activeElement && document.activeElement.id") == 'as-t', pg.evaluate("() => document.activeElement && (document.activeElement.id || document.activeElement.tagName)"))
        ok('A4 la zona cortés sigue siendo una sola (#as-r) y el historial no anuncia', pg.evaluate("() => document.querySelectorAll('#dlg [aria-live=polite]').length") == 1 and pg.evaluate("() => (document.querySelector('#as-h .as-hist')||document.getElementById('as-h')).getAttribute('aria-live')") in ('off', None), '')
        c.close()
        # confirmar y descartar: la línea actualizada queda a la vista (tamaño pequeño, respuesta larga y dos propuestas)
        for idioma in ('es', 'en'):
            c, pg = nuevo(b, 320, 568, idioma); abrir(pg)
            RESP.update(respuesta=larga(idioma, 1), cambios=CAMBIOS[:2]); preguntar(pg, 'Q1')
            # descartar: otra pregunta sin aprobar; la línea nueva se ve y la de la propuesta anterior pasa a «no se agregó nada»
            RESP.update(respuesta=larga(idioma, 2), cambios=[]); preguntar(pg, 'Q2'); pg.wait_for_timeout(150)
            m = pg.evaluate(MIDE)
            ok(f'A4 {idioma} · al descartar (otra pregunta) la línea nueva queda a la vista', m.get('dentro') and not m.get('tapa'), m)
            hist = pg.evaluate("() => [...document.querySelectorAll('#as-h .as-estado')].map(e => e.dataset.estado)")
            ok(f'A4 {idioma} · la línea de la propuesta no aprobada quedó como «no»', hist[:1] == ['no'], hist)
            c.close()
            # confirmar con un fallo: la propuesta cambió (otra actividad ese día); el panel sigue abierto y la línea nueva está a la vista
            c, pg = nuevo(b, 320, 568, idioma); abrir(pg)
            RESP.update(respuesta=larga(idioma, 1), cambios=CAMBIOS[:1]); preguntar(pg, 'Q1')
            pg.evaluate("() => window.__it27.E.plan.push({ id: 'otra-7c', d: 6, h: '12:00', quien: 'ambos', txt: 'Otra actividad ese día', dur_min: 60 })")
            pg.click('#as-ok'); pg.wait_for_timeout(900)
            m = pg.evaluate(MIDE); t = pg.evaluate("() => document.querySelector('#as-r .as-estado .as-estado-txt').innerText")
            ok(f'A5 {idioma} · tras una propuesta que cambió, la línea dice lo que pasó y no manda a una propuesta que ya no está: «{t}»', 'revisa la propuesta de abajo' not in t and 'review the proposal below' not in t and ('No se agregó nada' in t or 'Nothing was added' in t), t)
            ok(f'A5 {idioma} · y no queda tarjeta «Agregar esto» ni botón', pg.evaluate("() => !document.querySelector('#as-r .hall') && !document.getElementById('as-ok')"), '')
            ok(f'A4 {idioma} · al confirmar con fallo, la línea actualizada queda a la vista', m.get('dentro') and not m.get('tapa'), m)
            c.close()
    # ---- A6 · «pendiente de enviar» se actualiza solo
    if SOLO in ('', 'a5a6', 'resto'):
        for idioma in ('es', 'en'):
            c, pg = nuevo(b, 360, 740, idioma); abrir(pg)
            RESP.update(respuesta=CORTA[idioma], cambios=CAMBIOS[:1]); preguntar(pg, 'Q1')
            c.set_offline(True); pg.evaluate("() => window.dispatchEvent(new Event('offline'))")
            pg.click('#as-ok'); pg.wait_for_timeout(5200)
            hist = pg.evaluate("() => { const h = JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k => k.startsWith('it27-as-hist'))) || '[]'); return h.map(x => x.e); }")
            # el diálogo se cierra al guardar; se reabre para leer la línea del historial
            pg.click('#h-as'); pg.wait_for_selector('#as-t'); t0 = pg.evaluate("() => (document.querySelector('#as-h .as-estado .as-estado-txt')||{}).innerText || ''")
            ok(f'A6 {idioma} · sin conexión la línea dice «pendiente de enviar» (estado verdadero en ese momento): «{t0}»', 'pendiente de enviar' in t0 or 'waiting to send' in t0, (hist, t0))
            pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
            c.set_offline(False); pg.evaluate("() => window.dispatchEvent(new Event('online'))"); pg.wait_for_timeout(4500)
            pg.click('#h-as'); pg.wait_for_selector('#as-t'); t1 = pg.evaluate("() => (document.querySelector('#as-h .as-estado .as-estado-txt')||{}).innerText || ''")
            ok(f'A6 {idioma} · cuando la cola envía, la línea de ese turno ya no dice «pendiente»: «{t1}»', t1 and 'pendiente de enviar' not in t1 and 'waiting to send' not in t1 and ('Agregado' in t1 or 'Added' in t1), t1)
            c.close()
        # el servidor rechaza el envío pendiente (se simula el rechazo con el gancho de pruebas de la demo): la línea dice que no se guardó y por qué
        c, pg = nuevo(b, 360, 740, 'es'); abrir(pg)
        RESP.update(respuesta=CORTA['es'], cambios=CAMBIOS[:1]); preguntar(pg, 'Q1')
        c.set_offline(True); pg.evaluate("() => window.dispatchEvent(new Event('offline'))")
        pg.click('#as-ok'); pg.wait_for_timeout(5200)
        fid = pg.evaluate("() => { const r = window.__it27.E.plan.find(p => p.origen === 'asistente'); return r ? r.id : null; }")
        c.set_offline(False)
        try: pg.evaluate("([k]) => window.__it27.fallaFila(k, 'sin permiso')", ['plan:' + str(fid)])
        except Exception as e: print('  (sin gancho de pruebas fallaFila:', str(e)[:60], ')')
        pg.evaluate("() => window.dispatchEvent(new Event('online'))"); pg.wait_for_timeout(4500)
        pg.click('#h-as'); pg.wait_for_selector('#as-t'); t2 = pg.evaluate("() => (document.querySelector('#as-h .as-estado .as-estado-txt')||{}).innerText || ''")
        ok(f'A6 es · si el servidor rechaza el envío pendiente, la línea dice que no se pudo guardar y por qué: «{t2}»', 'no se pudo guardar' in t2 and 'sin permiso' in t2, t2)
        c.close()
    # ---- A9 · el formulario del diálogo no desborda de 180 a 240 px
    if SOLO in ('', 'a9', 'resto'):
        malas = []
        for idioma in ('es', 'en'):
            for w in (180, 195, 210, 225, 240):
                for props in (0, 2):
                    c, pg = nuevo(b, w, 640, idioma); abrir(pg)
                    if props:
                        RESP.update(respuesta=CORTA[idioma], cambios=CAMBIOS[:2]); preguntar(pg, 'Q1')
                    m = pg.evaluate("""() => { const d = document.getElementById('dlg'), f = document.getElementById('dlg-f'), dr = d.getBoundingClientRect();
                      const fuera = [...f.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > dr.right - 1 || r.left < dr.left - 1); }).map(e => (e.id || e.className || e.tagName) + ':' + Math.round(e.getBoundingClientRect().right - dr.right)).slice(0, 4);
                      return { dlg: d.scrollWidth - d.clientWidth, form: f.scrollWidth - f.clientWidth, doc: document.documentElement.scrollWidth - innerWidth, fuera }; }""")
                    if m['dlg'] > 0 or m['form'] > 0 or m['doc'] > 0 or m['fuera']: malas.append((idioma, w, props, m))
                    c.close()
        ok('A9 sin desplazamiento horizontal en el diálogo del asistente de 180 a 240 px, en es y en, con 0 y 2 propuestas', not malas, malas[:3])
    # ---- R2 · nota de la casilla manual en la sección de reservas
    if SOLO in ('', 'r2', 'resto'):
        for idioma, esp in (('es', 'Necesita entrada'), ('en', 'Needs a ticket')):
            c, pg = nuevo(b, 360, 740, idioma)
            pg.click('#tabs [data-t=mas]'); pg.click('#t-mas [data-sub=reservas]'); pg.wait_for_timeout(300)
            nota = pg.evaluate("() => { const n = document.querySelector('.res-nota-manual'); return n ? { txt: n.innerText, vis: n.getBoundingClientRect().height > 0 } : null; }")
            ok(f'R2 {idioma} · la sección de reservas trae la nota fija que dice de la casilla «{esp}»', nota and nota['vis'] and esp in nota['txt'], nota)
            if nota:
                pg.click('.res-nota-manual button'); pg.wait_for_timeout(300)
                ok(f'R2 {idioma} · un toque lleva al Día (donde cada actividad tiene Editar)', pg.evaluate("() => document.querySelector('#tabs [data-t=dia]').getAttribute('aria-current') === 'page'"), '')
            c.close()
    b.close()
print(f'\nprueba_p9_vuelta7c.py: {ok_n} bien, {fallas} fallas'); sys.exit(1 if fallas else 0)
