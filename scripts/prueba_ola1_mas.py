# Ola 1 · paquete Más, accesibilidad e idioma. Correr SOLO: BASE=http://localhost:8775 python3 scripts/prueba_ola1_mas.py   (FOTOS=carpeta guarda capturas)
import os, re, sys, json, subprocess
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8775'); FOTOS = os.environ.get('FOTOS')
RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:330])
def abrir(b, ancho=390, alto=844, idioma='en', query=''):
    c = b.new_context(viewport={'width': ancho, 'height': alto}, service_workers='block', accept_downloads=True)
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'")
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo&asistente{query}'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(900)
    return c, pg, errs
def tab(pg, t): pg.evaluate(f"document.querySelector('#tabs [data-t=\"{t}\"]')?.click()"); pg.wait_for_timeout(450)
def foto(pg, n, full=True):
    if FOTOS: os.makedirs(FOTOS, exist_ok=True); pg.screenshot(path=os.path.join(FOTOS, n + '.png'), full_page=full)
SMALL = """(sec) => [...document.querySelectorAll(sec + ' button, ' + sec + ' a, ' + sec + ' select, ' + sec + ' summary, ' + sec + ' input:not([type=hidden]):not([type=checkbox])')].filter(e => { const b = e.getBoundingClientRect(); if (!b.width || !b.height) return false; let w = b.width, h = b.height; const a = getComputedStyle(e, '::after'); if (a.content !== 'none' && a.position === 'absolute') { const n = v => { const x = parseFloat(v); return Number.isFinite(x) ? x : 0; }; w = Math.max(w, parseFloat(a.width) || 0, b.width - n(a.left) - n(a.right)); h = Math.max(h, parseFloat(a.height) || 0, b.height - n(a.top) - n(a.bottom)); } return h < 44 || w < 44; /* unión: la zona táctil cuenta el ::after que la agranda (pin del mapa del paquete Día, 22 px visibles y 44 táctiles) */ }).map(e => e.tagName + '.' + e.className + ' ' + Math.round(b = e.getBoundingClientRect(), 0) )"""
SMALL = SMALL.replace("Math.round(b = e.getBoundingClientRect(), 0)", "Math.round(e.getBoundingClientRect().width) + 'x' + Math.round(e.getBoundingClientRect().height)")
SRC = open(os.path.join(RAIZ, 'web/app.js'), encoding='utf-8').read()
with sync_playwright() as pw:
    b = pw.chromium.launch()
    print('Viaje · orden y pantallas (antes Más: LED-110, LED-057, M01, M03; ola 3 LED-261)')
    c, pg, errs = abrir(b); tab(pg, 'mas')
    alto = pg.evaluate("document.querySelector('#t-mas').scrollHeight"); print('    alto de Viaje:', alto, 'px (Más medía 5253 en la v44 y ~3500 en la v46)')
    ok('Viaje mide menos de 3 600 px a 390 de ancho', alto < 3600, alto)
    ok('Viaje abre en cuatro tarjetas y tres filas (ola 3: ya no hay secciones plegables)', pg.evaluate("[...document.querySelectorAll('#t-mas [data-sub]')].map(b => b.dataset.sub).join()") == 'stays,transport,reservas,juntos,moverse,docs,actividad')
    def en(sub, sel): pg.evaluate(f"document.querySelector('#tabs [data-t=mas]').click()"); pg.wait_for_timeout(300); pg.evaluate(f"document.querySelector('#t-mas [data-sub={sub}]').click()"); pg.wait_for_timeout(300); return pg.evaluate(f"!!document.querySelector({sel!r})")
    en_viaje = en('stays', '#n-hotel') and en('transport', '#n-tras') and en('juntos', '[data-ac]') and en('actividad', '#d-quitados, #d-hist')
    pg.evaluate("document.querySelector('#yo').click()"); pg.wait_for_timeout(300)
    en_cuenta = pg.evaluate("['[data-con]', '#f-perfil', '#d-conexiones', '#salir', '#d-mis-datos'].every(s => document.querySelector('#t-cuenta ' + s))")
    tab(pg, 'falta'); en_pend = pg.evaluate("!!document.querySelector('#n-tarea-p')")
    ok('nada se quitó: agregar hotel y traslado, acuerdos (en Viaje); perfil, interruptores, conexiones, datos y sesión (en la cuenta); tareas (en Pendientes)',
       en_viaje and en_cuenta and en_pend, (en_viaje, en_cuenta, en_pend))
    tab(pg, 'mas'); h = pg.evaluate("[...document.querySelectorAll('#t-mas h2')].map(e => e.textContent)")
    ok('un solo título h2 de página (más la tarjeta «To confirm» de otro módulo)', h[0] == 'Trip' and len(h) <= 2, h)
    pg.evaluate("document.querySelector('#yo').click()"); pg.wait_for_timeout(300)
    ok('la cuenta va por bloques con título h3', pg.evaluate("document.querySelectorAll('#t-cuenta h3.mas-h').length") >= 3)
    ok('sin «Italia, coming soon» en las preferencias (M03)', 'coming soon' not in pg.evaluate("(document.querySelectorAll('#t-cuenta details').forEach(d => d.open = true), document.querySelector('#t-cuenta').innerText)").lower())
    foto(pg, 'mas_390_en'); ok('sin errores', not errs, errs); c.close()
    print('Más · perfil explicado, mascota, ?piel (LED-170, LED-118, F086)')
    c, pg, errs = abrir(b, query='&piel=memphis'); pg.evaluate("document.querySelector('#yo').click()"); pg.wait_for_timeout(300); pg.evaluate("document.querySelectorAll('#t-cuenta details').forEach(d => d.open = true)")
    ok('con ?piel=memphis el perfil marca Memphis como estilo en uso y dice por qué', pg.evaluate("document.querySelector('[data-op=piel][data-v=Memphis]').classList.contains('on')") and 'opened with ?piel=Memphis' in pg.inner_text('.nota-piel'), pg.evaluate("document.querySelector('.nota-piel')?.textContent"))
    ok('el nombre de la mascota dice para qué sirve', 'Only used to add a to-do' in pg.inner_text('#f-perfil') and 'Recommendations and the day plan use these answers' in pg.inner_text('#f-perfil'))
    c.close()

    print('Más · historial, datos propios (LED-111, LED-169; lógica en prueba_ola1_mas.mjs)')
    r = subprocess.run(['node', os.path.join(RAIZ, 'scripts/prueba_ola1_mas.mjs')], capture_output=True, text=True)
    ok('historial en lenguaje de viajero y paquete de datos: prueba de Node', r.returncode == 0, r.stdout[-300:])
    c, pg, errs = abrir(b); pg.evaluate("document.querySelector('#yo').click()"); pg.wait_for_timeout(300); pg.evaluate("document.querySelector('#d-mis-datos').open = true")
    with pg.expect_download() as d: pg.evaluate("document.querySelector('#exportar').click()")
    ruta = d.value.path(); datos = json.load(open(ruta))
    ok('«Download my data» baja un JSON local con las tablas cargadas', d.value.suggested_filename.startswith('insieme-mis-datos-') and 'tareas' in datos['tablas'] and len(datos['tablas']['hoteles']) >= 1, list(datos)[:5])
    # (R9 B04.5) Expectativa cambiada: si la base ya tiene borrar_mi_cuenta (la demo la simula) se ofrece el borrado con su explicación; si no, se sigue diciendo que no está disponible.
    tx = pg.evaluate("document.querySelector('#d-mis-datos').textContent")
    ok('el borrado integral: o se ofrece con explicación (la base tiene la función) o se dice honestamente que no está disponible', 'not available inside the app yet' in tx or ('Delete my account' in tx and 'What stays' in tx))

    print('Más · transporte (LED-112, M04, M02)')
    tab(pg, 'mas'); pg.evaluate("document.querySelector('#t-mas [data-sub=moverse]').click()"); pg.wait_for_timeout(300); pg.evaluate("document.querySelectorAll('details.mv-ciudad, details.transp').forEach(d => d.open = true)"); pg.wait_for_timeout(300)
    t = pg.inner_text('#t-mas')
    # s_vuelta2b D-M4 y s_vuelta3a (Getting around P3): con rango de lectura y edad 0 el encabezado no dice la edad; en los demás casos la sigue diciendo
    mf = re.search(r'Pages read on ([^.]*?\d{4})( \((?:today|\d+ days? ago)\))?\.', t)
    ok('dice la fecha del dato y su antigüedad', mf is not None and (mf.group(2) is not None or ' to ' in mf.group(1)), t[t.find('Pages read'):][:120])
    ok('Pompeya, Siena y San Gimignano ya tienen guía propia (ola 5): no queda la frase de «sin notas propias»', 'No notes of their own for' not in t and all(any(n in x for x in pg.evaluate("[...document.querySelectorAll('details.transp > summary')].map(s => s.innerText)")) for n in ('Pompeii', 'Siena', 'San Gimignano')))
    ok('el aviso «Unofficial» sale una vez por ciudad (el resto, una marca corta)', pg.evaluate("[...document.querySelectorAll('details.transp')].every(d => d.querySelectorAll('.chip.noof').length <= 1)") and pg.evaluate("document.querySelectorAll('.noof-m').length") > 0)
    ok('cada ciudad lleva su fecha de revisión o «To check before the trip»', pg.evaluate("document.querySelectorAll('.mv-rev').length === 7 && [...document.querySelectorAll('.mv-rev')].every(s => /Checked |To check before the trip/.test(s.innerText))"))
    ok('en inglés los operadores salen en inglés', 'y buses urbanos' not in t and 'Unico Campania system' in t)
    foto(pg, 'mas_transporte_390_en'); c.close()

    print('Controles de 44 px, tipografía y horizontal (LED-092, LED-103)')
    c, pg, errs = abrir(b)
    for sec in ('mas', 'comer', 'dia'):
        tab(pg, sec); pg.evaluate(f"document.querySelectorAll('#t-{sec} details').forEach(d => d.open = true)"); m = pg.evaluate(SMALL, '#t-' + sec)
        if sec == 'dia': m = [x for x in m if not x.startswith('A. 65x')]  # crédito de foto: franja de 24 px (P4), zona táctil de 44 px por ::after
        ok(f'{sec}: ningún control de menos de 44 px', not m, m[:6])
    ok('el selector de días no usa texto de menos de 12 px', pg.evaluate("[...document.querySelectorAll('#dias *')].every(e => parseFloat(getComputedStyle(e).fontSize) >= 12 || !e.textContent.trim())"))
    ok('el avatar de la cabecera, que es un control, ya no mide 17 px de alto (LED-092 habla del saludo; el subtítulo es texto, no control)', pg.evaluate("document.querySelector('#yo').getBoundingClientRect().height") >= 44)
    c.close()
    c, pg, errs = abrir(b, 844, 390)
    fijo = pg.evaluate("['#dias', '#tabs'].map(s => { const e = document.querySelector(s), p = getComputedStyle(e).position; return (p === 'fixed' || p === 'sticky') ? e.getBoundingClientRect().height : 0; }).reduce((a, b) => a + b, 0)")
    print('    barras fijas en horizontal:', fijo, 'de 390 px (antes 173)')
    ok('en horizontal las barras fijas ocupan menos de 25 % de la altura', fijo < 98, fijo); foto(pg, 'dia_horizontal', False); c.close()

    print('Accesibilidad de diálogos, foco y salto (LED-100, LED-101)')
    c, pg, errs = abrir(b); tab(pg, 'mas'); pg.evaluate("document.querySelector('#t-mas [data-sub=stays]').click()"); pg.wait_for_timeout(300)
    pg.evaluate("document.querySelector('#t-mas [data-hot]').focus()"); pg.evaluate("document.querySelector('#t-mas [data-hot]').click()"); pg.wait_for_timeout(400)
    nom = pg.evaluate("(() => { const d = document.querySelector('#dlg'); const id = d.getAttribute('aria-labelledby'); return id && document.getElementById(id)?.textContent; })()")
    ok('el diálogo se nombra con su título', nom == 'Edit hotel', nom)
    sin = pg.evaluate("[...document.querySelectorAll('#dlg-f input:not([type=hidden]), #dlg-f select, #dlg-f textarea')].filter(e => !(e.labels && e.labels.length) && !e.getAttribute('aria-label')).map(e => e.name)")
    ok('todos los campos del diálogo tienen nombre accesible', not sin, sin)
    pg.evaluate("document.querySelector('#dlg-f [value=no]').click()"); pg.wait_for_timeout(300)
    ok('al cancelar, el foco vuelve al botón que abrió el diálogo', pg.evaluate("document.activeElement?.dataset?.hot") is not None, pg.evaluate("document.activeElement?.outerHTML.slice(0, 80)"))
    tab(pg, 'falta'); pg.evaluate("document.querySelector('#n-tarea-p').click()"); pg.wait_for_timeout(400)
    sin = pg.evaluate("[...document.querySelectorAll('#dlg-f input:not([type=hidden]), #dlg-f select, #dlg-f textarea')].filter(e => !(e.labels && e.labels.length) && !e.getAttribute('aria-label')).map(e => e.name)")
    ok('«Add task» (campos con placeholder y un select sin etiqueta) también queda con nombre', not sin and pg.evaluate("(() => { const s = document.querySelector('#dlg-f [name=dueno]'); return s.getAttribute('aria-label') || (s.labels[0]?.childNodes[0]?.textContent || '').trim(); })()") == 'Who', sin)
    pg.evaluate("document.querySelector('#dlg-f [value=no]').click()"); pg.wait_for_timeout(300)
    ok('hay enlace de salto que lleva el foco al contenido', pg.evaluate("(() => { const a = document.querySelector('a.salto'); a.focus(); a.click(); return document.activeElement.id === 'contenido' || location.hash === '#contenido'; })()"))
    ok('el foco no queda tapado por la barra inferior (scroll-padding)', pg.evaluate("parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom)") >= 100)
    c.close()

    print('Palabras partidas (LED-089), sombras (LED-097), contraste (LED-119)')
    for w in (320, 360):
        c, pg, errs = abrir(b, w, 780); partidas = []
        for t in ('falta', 'comer', 'gastos', 'mas'):
            tab(pg, t)
            partidas += pg.evaluate("""(() => { const r = []; document.querySelectorAll('main section:not([hidden]) h2, main section:not([hidden]) h3, .marca h1').forEach(h => {
              const tw = document.createTreeWalker(h, NodeFilter.SHOW_TEXT); const ns = []; while (tw.nextNode()) ns.push(tw.currentNode);
              ns.forEach(n => { n.textContent.split(/(\\s+)/).filter(x => x.trim().length > 3).forEach(p => { let i = n.textContent.indexOf(p); const g = document.createRange(); g.setStart(n, i); g.setEnd(n, i + p.length); if (g.getClientRects().length > 1) r.push(p); }); }); }); return r; })()""")
        ok(f'a {w} px ningún título parte una palabra a media palabra', not partidas, partidas); c.close()
    c, pg, errs = abrir(b); d = pg.evaluate("(() => { const s = document.createElement('div'); s.className = 'siguiente grande'; const q = document.createElement('div'); q.className = 'siguiente'; document.body.append(s, q); const r = [getComputedStyle(s).boxShadow, getComputedStyle(q).boxShadow]; s.remove(); q.remove(); return r; })()")
    ok('la tarjeta destacada y la normal tienen la misma sombra', d[0] == d[1] and d[0] != 'none', d)
    fuente = open(os.path.join(RAIZ, 'web/ola1_mas.css'), encoding='utf-8').read()
    ok('la variable del rosa candidato #AE336E está lista y sin usar', '--rosa-a-candidato:#AE336E' in fuente and 'var(--rosa-a-candidato)' not in fuente.split('*/', 3)[-1])
    c.close()

    print('Idioma, enlaces de tren, fechas del código (LED-104, LED-114, LED-069, LED-168)')
    if os.path.exists(os.path.join(RAIZ, 'PARCHES_TRANSVERSALES.json')):  # comprobación de la entrega del paquete; en la copia unida los parches los aplica y revisa la unión
        r = subprocess.run(['python3', os.path.join(RAIZ, 'scripts/ola1_aplicar_parches.py'), RAIZ, '--verificar'], capture_output=True, text=True)
        ok('los parches transversales están aplicados y cada texto es único', r.returncode == 0 and 'ya estaba aplicado' in r.stdout and 'aplicado en' not in r.stdout.replace('ya estaba aplicado en', ''), r.stdout + r.stderr)
    ok('«Time on your own» / «Up next» / «Ask the assistant» ya no mezclan idioma en español', all(x in open(os.path.join(RAIZ, f), encoding='utf-8').read() for f, x in [('web/app.js', "'Tiempo para ti'"), ('web/app.js', "'Lo siguiente'"), ('web/reencuentro_ui.js', "'¿Vas a llegar tarde?'")]))
    c, pg, errs = abrir(b); tab(pg, 'mas'); pg.evaluate("document.querySelector('#t-mas [data-sub=transport]').click()"); pg.wait_for_timeout(300); pg.evaluate("document.querySelector('#n-tras').click()"); pg.wait_for_timeout(400)
    pg.evaluate("(() => { const f = document.querySelector('#dlg-f'); f.elements.de.value = 'Roma'; f.elements.a.value = 'Florencia'; f.elements.a.dispatchEvent(new Event('input')); })()"); pg.wait_for_timeout(300)
    tx = pg.evaluate("document.querySelector('#tren-links')?.innerText")
    ok('los enlaces de tren dicen que abren la página de inicio y que hay que escribir la fecha', tx and 'home page' in tx and 'Enter' in tx and 'Trenitalia ·' not in tx, tx); c.close()
    ok('sin fechas del viaje escritas en el código (fecha(3) fuera; bhDias usa PRIMERO/ULTIMO)', 'PRIMERO() : 3)' not in SRC and not re.search(r'bhDias\(\d+,\s*\d+', SRC))
    sql = open(os.path.join(RAIZ, 'supabase/migraciones/2026-12-09_codex_sql.sql'), encoding='utf-8').read()
    ok('cambiar el texto de un acuerdo abre versión nueva: hay que volver a aceptar (SQL, por lectura; no se ejecutó)', 'Cambiar el texto abre versión nueva' in sql and 'new.version := old.version + 1' in sql)
    b.close()
print(f'\n{ok_n} de {ok_n + fallas} pruebas pasaron'); sys.exit(1 if fallas else 0)
