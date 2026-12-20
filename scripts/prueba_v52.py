# v52 · la pecera (tanque de mariscos vivos) era una anécdota: ningún texto visible ni aria-label la menciona, deja de ser criterio,
# y la leyenda de los días dice qué significa el punto ámbar. En la demo (Teo y Mia, viaje del 3 al 18 de mayo de 2032), es y en, como Teo y como Mia.
#   BASE=http://localhost:8852 nice -n 15 python3 scripts/prueba_v52.py        (SOLO=a|b|c|d para una parte)
#  A  recorrido: Comer (varios días, fichas y plegables abiertos), Día, Pendientes, Cuenta/perfil, recomendaciones: sin pecera en texto, aria-label ni title
#  B  un lugar con `tanque: true` inyectado se muestra (no se esconde) y «Sirve para los dos» sale con un plato con fuente para cada quien
#  C  un perfil con la respuesta vieja («No live seafood tanks») no rompe ni la muestra: se marca «Nothing in particular»
#  D  la leyenda de los días: «days with open items» / «días con pendientes» (a la vista en pantallas anchas; en un teléfono «open items» / «pendientes»,
#     con la frase completa para lectores), cabe a 320, 390 y 1024 px sin empujar ni recortar el encabezado
import os, re
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8852')
SOLO = os.environ.get('SOLO', '')
RELOJ = '2032-04-20T12:00:00'
NOM = {'osv': 'Teo', 'lau': 'Mia'}
PROHIBIDO = re.compile(r'pecera|tanque|seafood tank|live seafood|mariscos vivos', re.I)
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:500])
def abrir(b, idioma, yo, ancho=390, alto=844, reloj=RELOJ):
    c = b.new_context(viewport={'width': ancho, 'height': alto}, service_workers='block'); c.clock.set_fixed_time(reloj)
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)[:200]))
    pg.route(re.compile(r'https://(?!localhost).*'), lambda r: r.abort())
    pg.goto(f"{BASE}/web/?demo&yo={yo}"); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(800)
    return c, pg
def ir_dia(pg, d): pg.evaluate(f"document.querySelector('#dias [data-d=\"{d}\"]').click()"); pg.wait_for_timeout(400)
def tab(pg, t): pg.evaluate(f"document.querySelector('#tabs [data-t=\"{t}\"]').click()"); pg.wait_for_timeout(400)
def abre_todo(pg): pg.evaluate("document.querySelectorAll('details').forEach(d => d.open = true)"); pg.wait_for_timeout(150)
# Todo lo que se lee o se oye: texto visible (con plegables abiertos) + aria-label + title + alt + placeholder + value de botones.
LEIBLE = """() => [document.body.innerText, ...[...document.querySelectorAll('[aria-label],[title],[alt],[placeholder]')].flatMap(e => ['aria-label', 'title', 'alt', 'placeholder'].map(a => e.getAttribute(a) || '')),
  ...[...document.querySelectorAll('button[data-v], input[type=hidden]')].map(e => (e.dataset.v || '') + ' ' + (e.value || ''))].join('\\n')"""
def sin_pecera(pg, et, donde):
    t = pg.evaluate(LEIBLE); m = PROHIBIDO.findall(t)
    ok(f'{et} · {donde}: sin pecera en texto, aria-label ni title', not m, [x for x in re.findall(r'.{0,40}(?:' + PROHIBIDO.pattern + r').{0,40}', t, re.I)][:3])

def parte_a(b):
    print('A · recorrido sin pecera')
    for idioma in ('es', 'en'):
        for yo in ('osv', 'lau'):
            et = f'{idioma} {NOM[yo]}'; c, pg = abrir(b, idioma, yo)
            tab(pg, 'comer')
            for d in (3, 5, 6, 7, 9, 12):
                ir_dia(pg, d); abre_todo(pg); sin_pecera(pg, et, f'Comer día {d}')
            ok(f'{et} · Comer: el orden explica «plato con fuente para cada quien»', re.search(r'un plato con fuente para cada quien|a dish with a source for each', pg.inner_text('#t-comer')) is not None, pg.inner_text('#t-comer')[:200])
            tab(pg, 'dia')
            for d in (3, 5, 9):
                ir_dia(pg, d); abre_todo(pg); sin_pecera(pg, et, f'Día {d} (con recomendaciones)')
            tab(pg, 'falta'); abre_todo(pg); sin_pecera(pg, et, 'Pendientes')
            tab(pg, 'mas'); abre_todo(pg); sin_pecera(pg, et, 'Viaje')
            pg.evaluate("document.querySelector('#yo').click()"); pg.wait_for_timeout(500); abre_todo(pg); sin_pecera(pg, et, 'Cuenta y perfil')
            ops = pg.evaluate("[...document.querySelectorAll('[data-op=evito]')].map(e => e.dataset.v)")
            ok(f'{et} · perfil: «evito» ofrece solo «Nothing in particular» y «No seafood at all»', ops == ['Nothing in particular', 'No seafood at all'], ops)
            reglas = pg.evaluate("document.querySelector('#t-cuenta .perfil-reglas')?.innerText || ''")
            ok(f'{et} · las reglas del viaje siguen diciendo vegetariana y carne o mariscos', re.search(r'vegetarian', reglas, re.I) and re.search(r'meat or seafood|carne o mariscos', reglas), reglas)
            ok(f'{et} · sin errores de página', not pg.errs, pg.errs[:3]); c.close()

# Un lugar de Roma con `tanque: true`, platos con fuente para cada quien y la evidencia retirada; otro sin fuente en el plato de él.
INYECTA = """() => { const I = __it27, E = I.E; const ev = (l, c, v) => ({ id: l + c, lugar_id: l, campo: c, valor: v, fragmento: 'x', fuente_url: 'https://e.test/' + l, verificado: '2032-03-01T00:00:00Z' });
  E.lugares = [...E.lugares.filter(l => !/^v52/.test(l.id)), { id: 'v52t', nombre: 'Trattoria Prueba T', tipo: 'comida', ciudad: 'Roma', lat: 41.8986, lng: 12.4769, veredicto: 'QUEDA', fuente: 'https://e.test/v52t', verificado: '2032-03-01', tanque: true },
    { id: 'v52s', nombre: 'Osteria Sin Fuente', tipo: 'comida', ciudad: 'Roma', lat: 41.899, lng: 12.477, el: 'Carne' }];
  E.evidencias = [...(E.evidencias || []).filter(e => !/^v52/.test(e.lugar_id)), ev('v52t', 'plato_lau', { nombre: 'Cacio e pepe' }), ev('v52t', 'plato_osv', { nombre: 'Abbacchio' }), ev('v52t', 'alerta:pecera', { valor: 'si', base: 'foto' }),
    ev('v52s', 'plato_lau', { nombre: 'Pasta al pomodoro' })];
  I.pintar(); }"""
TARJ = "(n) => { const a = [...document.querySelectorAll('#t-comer .op-comida:not(.op-ref), #t-comer .ficha')].find(x => (x.querySelector('h4, h3')?.textContent || '').trim() === n); return a ? { txt: a.textContent, cumple: a.classList.contains('cumple'), chip: a.querySelector('.chip.ok')?.textContent || '' } : null; }"
def parte_b(b):
    print('B · un lugar con `tanque: true` se muestra y «Sirve para los dos» = plato con fuente para cada quien')
    for idioma in ('es', 'en'):
        for yo in ('osv', 'lau'):
            et = f'{idioma} {NOM[yo]}'; c, pg = abrir(b, idioma, yo)
            tab(pg, 'comer'); ir_dia(pg, 4); pg.evaluate(INYECTA); pg.wait_for_timeout(400); abre_todo(pg)
            t = pg.evaluate(TARJ, 'Trattoria Prueba T'); s = pg.evaluate(TARJ, 'Osteria Sin Fuente')
            dos = 'Sirve para los dos' if idioma == 'es' else 'Works for both of you'
            ok(f'{et} · el lugar con `tanque: true` sale en Comer (no se esconde)', t is not None, pg.inner_text('#t-comer')[:300])
            ok(f'{et} · y «{dos}» con su plato con fuente para cada quien', t and t['cumple'] and t['chip'] == dos and ('Cacio e pepe' in t['txt'] and 'Abbacchio' in t['txt']), t)
            ok(f'{et} · el que no tiene fuente para un plato no dice «{dos}»', s is None or (not s['cumple'] and dos not in s['txt']), s)
            ok(f'{et} · nada en Comer lo esconde ni lo menciona («Escondimos…», «Mostrarlos»)', not re.search(r'Escondimos|We hid|Mostrarlos|Show them', pg.inner_text('#t-comer')), '')
            sin_pecera(pg, et, 'Comer con el lugar inyectado')
            tab(pg, 'falta'); abre_todo(pg); sin_pecera(pg, et, 'Pendientes con el lugar inyectado')
            ok(f'{et} · sin errores de página', not pg.errs, pg.errs[:3]); c.close()

def parte_c(b):
    print('C · perfil con la respuesta vieja')
    for idioma in ('es', 'en'):
        for yo in ('osv', 'lau'):
            et = f'{idioma} {NOM[yo]}'; c, pg = abrir(b, idioma, yo)
            pg.evaluate("(yo) => { const E = __it27.E; const p = E.perfil.find(x => x.rol === yo); if (p) p.respuestas = { ...(p.respuestas || {}), op_evito: 'No live seafood tanks', op_comida: 'Vegetarian, with cheese and eggs' }; else E.perfil.push({ rol: yo, respuestas: { op_evito: 'No live seafood tanks' } }); __it27.pintar(); }", yo)
            pg.evaluate("document.querySelector('#yo').click()"); pg.wait_for_timeout(500); abre_todo(pg)
            marcada = pg.evaluate("[...document.querySelectorAll('[data-op=evito]')].filter(e => e.classList.contains('on')).map(e => e.dataset.v)")
            oculta = pg.evaluate("document.querySelector('#f-perfil [name=op_evito]')?.value")
            ok(f'{et} · la respuesta vieja se muestra como «Nothing in particular» (marcada) y el formulario no la arrastra', marcada == ['Nothing in particular'] and oculta == 'Nothing in particular', (marcada, oculta))
            ok(f'{et} · no se escribió nada en el servidor por mostrarla', pg.evaluate("(yo) => __it27.E.perfil.find(x => x.rol === yo).respuestas.op_evito", yo) == 'No live seafood tanks', '')
            sin_pecera(pg, et, 'Cuenta con la respuesta vieja')
            tab(pg, 'comer'); abre_todo(pg); sin_pecera(pg, et, 'Comer con la respuesta vieja')
            ok(f'{et} · sin errores de página', not pg.errs, pg.errs[:3]); c.close()

LEY = """() => { const l = document.querySelector('#dias-ley'), h = document.querySelector('header'); if (!l) return null; const r = l.getBoundingClientRect(), hr = h.getBoundingClientRect();
  // «no empuja»: el encabezado mide lo mismo que con el texto de v51 («pending» / «pendiente») en el lugar del texto visible, y la leyenda va en una sola línea.
  const corta = l.querySelector('.ley-corta'), larga = l.querySelector('.ley-larga'), vis = el => !!el && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().width > 2;
  const visible = vis(corta) ? corta : larga, antes = visible?.textContent, alto = hr.height;
  if (visible) visible.textContent = /días|pendientes/.test(l.textContent) ? 'pendiente' : 'pending';
  const conV51 = h.getBoundingClientRect().height; if (visible) visible.textContent = antes;
  const fs = parseFloat(getComputedStyle(l).fontSize), unaLinea = r.height <= fs * 1.8;
  const ambar = [...document.querySelectorAll('#dias i.ambar')].map(i => i.title);
  return { txt: l.textContent, visible: visible?.textContent || '', larga: larga?.textContent || '', cortaOculta: corta?.getAttribute('aria-hidden') === 'true',
    dentro: r.left >= -0.5 && r.right <= innerWidth + 0.5 && r.top >= hr.top - 0.5 && r.bottom <= hr.bottom + 0.5,
    recorta: l.scrollWidth > l.clientWidth + 1, pagina: document.documentElement.scrollWidth > innerWidth + 1, alto, conV51, unaLinea, ambar, hayAmbar: ambar.length > 0 }; }"""
def parte_d(b):
    print('D · leyenda de los días: dice qué significa el punto ámbar y cabe')
    for idioma in ('es', 'en'):
        for ancho in (320, 390, 1024):
            for yo in ('osv', 'lau'):
                et = f'{idioma} {ancho}px {NOM[yo]}'; c, pg = abrir(b, idioma, yo, ancho=ancho)
                for t in ('dia', 'comer'):
                    tab(pg, t); x = pg.evaluate(LEY)
                    frase = 'días con pendientes' if idioma == 'es' else 'days with open items'
                    corta = 'pendientes' if idioma == 'es' else 'open items'
                    titulo = 'este día tiene pendientes' if idioma == 'es' else 'this day has open items'
                    ok(f'{et} · {t}: hay puntos ámbar y la leyenda dice «{frase}» para lectores (no «pending/pendiente» a secas)', x and x['hayAmbar'] and x['larga'] == frase and not re.search(r'(^|\s)(pending|pendiente)(\s|$)', x['txt']), x)
                    vis_ok = x and (x['visible'] == (frase if ancho >= 460 else corta)) and x['cortaOculta']
                    ok(f'{et} · {t}: a la vista dice «{frase if ancho >= 460 else corta}» (la forma corta, solo en pantallas angostas, va oculta a lectores)', vis_ok, x and (x['visible'], x['cortaOculta']))
                    ok(f'{et} · {t}: el texto para lectores sigue listando los días y el título de cada punto dice lo mismo para ese día', x and re.search(r'\((days|días) \d+(, \d+)*\)', x['txt']) and x['ambar'] and all(a == titulo for a in x['ambar']), x and (x['txt'], x['ambar'][:3]))
                    ok(f'{et} · {t}: cabe en el encabezado sin recortarse ni desbordar la página', x and x['dentro'] and not x['recorta'] and not x['pagina'], x)
                    ok(f'{et} · {t}: no empuja el encabezado (misma altura que con el texto de v51) y va en una sola línea', x and x['unaLinea'] and abs(x['alto'] - x['conV51']) <= 1, x and (x['alto'], x['conV51'], x['unaLinea']))
                ok(f'{et} · sin errores de página', not pg.errs, pg.errs[:3]); c.close()

with sync_playwright() as pw:
    b = pw.chromium.launch()
    for k, f in (('a', parte_a), ('b', parte_b), ('c', parte_c), ('d', parte_d)):
        if not SOLO or SOLO == k: f(b)
    b.close()
print(f'\n{ok_n} comprobaciones bien, {fallas} con falla'); raise SystemExit(1 if fallas else 0)
