# Ola 4 · paquete «recos y textos». Correr SOLO, en demo: BASE=http://localhost:8783 nice -n 15 python3 scripts/prueba_ola4_recos.py
import os, re
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8783')
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:330])
def abrir(b, idioma='es', yo='', reloj=None):
    c = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block')
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)[:200]))
    pg.on('dialog', lambda d: d.accept())
    if reloj: pg.clock.set_fixed_time(reloj)
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo{yo}'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(900)
    return c, pg
def clic(pg, sel): pg.evaluate("(s => { const e = document.querySelector(s); for (let n = e; n; n = n.parentElement) if (n.tagName === 'DETAILS') n.open = true; e.click(); })(%r)" % sel); pg.wait_for_timeout(350)
def tab(pg, t): clic(pg, f'#tabs [data-t="{t}"]')

with sync_playwright() as pw:
    b = pw.chromium.launch()

    print('H1 · La nota se explica con lo que se ve')
    c, pg = abrir(b, 'es')
    r = pg.evaluate("""() => { const out = []; for (const d of window.__it27.DIAS || []) {} return null; }""")
    hallado = None
    for d in range(3, 19):
        clic(pg, f'#dias [data-d="{d}"]')
        info = pg.evaluate("""() => [...document.querySelectorAll('.reco')].map(a => { const f = a.querySelector('details.ficha'); if (!f) return null; f.open = true;
          const filas = [...f.querySelectorAll('.ficha-barras li')].map(li => [+(/\\((\\d+) %\\)/.exec(li.firstElementChild.textContent)?.[1] || 0), +li.querySelector('b').textContent]);
          const t = /([\\d.]+)\\/3/.exec(f.querySelector('.ficha-total')?.textContent || ''); return { n: a.getAttribute('aria-label'), filas, total: t ? +t[1] : null }; }).filter(Boolean)""")
        if info: hallado = info; break
    ok('hay tarjetas con ficha en la demo', bool(hallado))
    # La demo trae lugares con solo cinco criterios (sin mayo_2027): ahí la app usa el total guardado y no hay nada que reconstruir; los 55 reales van en la prueba .mjs.
    completas = [i for i in (hallado or []) if len(i['filas']) == 6]
    malas = [i for i in completas if i['total'] is None or abs(sum(w * v for w, v in i['filas']) / 100 - i['total']) > 0.05]
    ok('las fichas con los seis criterios muestran peso y suman el total (±0.05)', not malas, malas or hallado)
    sp = pg.evaluate("""async () => { const R = await import('./recos.js'); const L = await (await fetch('../datos/recomendaciones.json')).json(); const r = L.find(x => x.id === 'santa-prassede');
      const d = document.createElement('div'); d.innerHTML = R.fichaHTML(r, null, 'es'); const f = [...d.querySelectorAll('.ficha-barras li')].map(li => [+/\\((\\d+) %\\)/.exec(li.firstElementChild.textContent)[1], +li.querySelector('b').textContent]);
      return { f, t: +/([\\d.]+)\\/3/.exec(d.querySelector('.ficha-total').textContent)[1] }; }""")
    ok('Santa Prassede en el navegador: seis componentes (3, 3, 3, 3, 2, 3) con pesos que dan 2.9', len(sp['f']) == 6 and sorted(v for _, v in sp['f']) == [2, 3, 3, 3, 3, 3] and abs(sum(w * v for w, v in sp['f']) / 100 - sp['t']) <= 0.05 and sp['t'] == 2.9, sp)
    c.close()

    print('H2 · Crédito de foto sin enlaces vacíos')
    c, pg = abrir(b, 'es'); sucios = []; tarjetas = 0; figuras = 0
    for d in range(3, 19):
        clic(pg, f'#dias [data-d="{d}"]')
        r = pg.evaluate("""() => ({ t: document.querySelectorAll('.reco').length, f: document.querySelectorAll('.reco-foto').length,
          sucios: [...document.querySelectorAll('.reco-foto figcaption')].filter(x => /,\\s*,|:\\s*,|,\\s*$/.test(x.textContent.trim()) || [...x.querySelectorAll('a')].some(a => !a.getAttribute('href') || !a.textContent.trim())).map(x => x.textContent) })""")
        tarjetas += r['t']; figuras += r['f']; sucios += r['sucios']
    ok('ningún crédito tiene coma suelta ni enlace vacío', not sucios and figuras > 0, (sucios, tarjetas, figuras))
    c.close()

    print('H3 · «Urgente» solo con fecha límite o consecuencia concreta')
    c, pg = abrir(b, 'es', reloj='2026-12-10T12:00:00')
    pg.evaluate("""() => { const H = window.__it27.H; }""")
    cuenta = pg.evaluate("""() => { const bs = [...document.querySelectorAll('#dias button')]; return { rojo: bs.filter(x => x.querySelector('i.rojo')).length, ambar: bs.filter(x => x.querySelector('i.ambar')).length, total: bs.length,
      dobles: bs.filter(x => (x.textContent.match(/urgente|pendiente/gi) || []).length > 1).length, titulos: bs.filter(x => x.querySelector('i[title]')).length, ocultos: bs.filter(x => x.querySelector('i') && !x.querySelector('i').hasAttribute('aria-hidden')).length } }""")
    ok('lejos del viaje la tira no marca todo como urgente', cuenta['rojo'] <= max(2, cuenta['total'] // 4), cuenta)
    ok('cada botón con marca dice su estado una sola vez (texto) y el punto va oculto a lectores (aria-hidden, con title solo para el ratón)', cuenta['dobles'] == 0 and cuenta['ocultos'] == 0, cuenta)
    ley = pg.evaluate("document.querySelector('#dias-ley')?.textContent || ''")
    ok('la leyenda habla de pendientes («días con pendientes» / v52), no de «por revisar»', 'por revisar' not in ley and ('días con pendientes' in ley or 'days with open items' in ley or not ley), ley)
    c.close()
    c, pg = abrir(b, 'en', reloj='2026-12-10T12:00:00')
    sr = pg.evaluate("[...document.querySelectorAll('#dias .sr')].map(x => x.textContent)")
    ok('en inglés las marcas dicen «urgent» o «pending»', all(re.search(r'urgent|pending', s) for s in sr) and not any('to check' in s for s in sr), sr)
    c.close()

    print('H4 · Tarea con fecha escrita a mano vs fecha vigente del plan')
    c, pg = abrir(b, 'es')
    pg.evaluate("""(() => { const E = window.__it27.E; E.tareas.push({ id: 't-txt', txt: 'Comprar boletos Borghese, lun 17', dueno: 'ambos', hecho: false }, { id: 't-ok2', txt: 'Comprar boletos Panteón, lun 3', dueno: 'ambos', hecho: false }, { id: 't-sin', txt: 'Revisar pasaportes, lun 17', dueno: 'ambos', hecho: false }); window.__it27.pintar(); })()""")
    tab(pg, 'falta'); av = pg.locator('#t-falta .aviso-fecha-tarea')
    ok('la tarea con «lun 17» en el texto avisa la fecha vigente del plan', av.count() == 1 and 'día 17' in av.first.inner_text() and '5 de mayo' in av.first.inner_text(), pg.inner_text('#t-falta')[-600:])
    ok('la que coincide o no nombra actividad no avisa', pg.locator('#t-falta .aviso-fecha-tarea').count() == 1)
    ok('no se tocó el texto de la tarea', pg.evaluate("window.__it27.E.tareas.find(x => x.id === 't-txt').txt") == 'Comprar boletos Borghese, lun 17')
    c.close()

    print('H5 · Textos')
    for idioma, frag, malo in [('en', 'If you set up bank-alert import', 'Your bank alerts go into Spending'), ('es', 'Si configuras la importación de alertas de tu banco', 'Los avisos de tu banco entran a Gastos')]:
        c, pg = abrir(b, idioma); clic(pg, '#yo'); t = pg.evaluate("document.querySelector('#t-cuenta')?.innerText || ''")
        ok(f'Cuenta ({idioma}): la promesa dice el esfuerzo real', frag in t and malo not in t, t[:200])
        tab(pg, 'gastos'); g = pg.inner_text('#t-gastos')
        ok(f'Gastos ({idioma}): la promesa de pagos que entran solos exige configurar la importación', ('set up bank-alert import' if idioma == 'en' else 'configuras la importación de alertas') in g, g[-400:])
        c.close()
    b.close()
print(f'\n{ok_n} ok, {fallas} fallas')
raise SystemExit(1 if fallas else 0)
