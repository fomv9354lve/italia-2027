# Ola 4 · paquete «dia»: una comprobación por hallazgo, en la demo (Teo y Mia). Correr SOLO:
#   BASE=http://localhost:8787 nice -n 15 python3 scripts/prueba_ola4_dia.py     (EVID=carpeta guarda capturas)
import math, os, re
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8787'); EVID = os.environ.get('EVID')
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:400])
def abrir(b, ancho=390, alto=844, idioma='en', yo=''):
    c = b.new_context(viewport={'width': ancho, 'height': alto}, service_workers='block')
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)[:200]))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo{yo}'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(900)
    return c, pg
def dia(pg, d): pg.evaluate(f"document.querySelector('#dias [data-d=\"{d}\"]').click()"); pg.wait_for_timeout(450)
def it(pg, js, *a): return pg.evaluate("(a) => { const I = window.__it27; " + js + " }", list(a))
def foto(pg, nombre):
    if EVID: os.makedirs(EVID, exist_ok=True); pg.screenshot(path=os.path.join(EVID, nombre + '.png'))
def dist(a, b):
    r = math.pi / 180; x = math.sin((b[0] - a[0]) * r / 2) ** 2 + math.cos(a[0] * r) * math.cos(b[0] * r) * math.sin((b[1] - a[1]) * r / 2) ** 2
    return 12742e3 * math.asin(math.sqrt(x))

with sync_playwright() as pw:
    b = pw.chromium.launch()

    print('1 · ancla de la distancia: la actividad con coordenadas más cercana, con su hora (no la última del día)')
    c, pg = abrir(b)
    it(pg, "I.E.plan.push({ id: 'x-bar', d: 6, h: '22:30', quien: 'osv', txt: 'Bar tardío de prueba', lat: 41.97, lng: 12.60 }); I.pintar();")
    dia(pg, 6)
    acts = it(pg, "return I.E.plan.filter(p => p.d === 6 && p.lat && !p.borrado).map(p => ({ n: p.txt_en || p.txt, h: p.h, lat: p.lat, lng: p.lng }))")  # la prueba corre en inglés: la tarjeta nombra la actividad en el idioma activo (txt_en), no en español
    tarjetas = it(pg, "return [...document.querySelectorAll('#dia .reco')].map(e => { const r = I.E.recomendaciones.find(x => x.nombre === e.querySelector('h3').textContent); return { nombre: e.querySelector('h3').textContent, lat: r && +r.lat, lng: r && +r.lng, donde: e.querySelector('.reco-donde')?.textContent || '' }; })")
    ok('hay tarjetas de recomendación en el día de prueba', len(tarjetas) >= 1, len(tarjetas))
    malas = []; con_hora = 0; bar = 0
    for t in tarjetas:
        if not t['donde'] or 'another city' in t['donde']: continue
        mejor = min(acts, key=lambda a: dist((t['lat'], t['lng']), (a['lat'], a['lng'])))
        esperado = f"from {mejor['n']}, {mejor['h']}"
        if esperado in t['donde']: con_hora += 1
        else: malas.append((t['nombre'], t['donde'], esperado))
        if 'Bar tardío' in t['donde']: bar += 1
    ok('cada tarjeta nombra la actividad más cercana con su hora («from <actividad>, HH:MM»)', con_hora >= 1 and not malas, malas[:2])
    ok('ninguna tarjeta mide contra el bar de las 22:30 salvo que sea la más cercana (aquí queda lejísimos: ninguna)', bar == 0, bar)
    foto(pg, 'ancla_en')
    c.close()
    c, pg = abrir(b, idioma='es'); it(pg, "I.E.plan.push({ id: 'x-bar', d: 6, h: '22:30', quien: 'osv', txt: 'Bar tardío de prueba', lat: 41.97, lng: 12.60 }); I.pintar();"); dia(pg, 6)
    rj = pg.locator('#dia .reco-donde').first.inner_text()
    ok('en español: «A unos N km en línea recta de <actividad>, HH:MM»', re.search(r'^A unos (\d+ m|[\d.]+ km) en línea recta de .+, \d\d:\d\d$', rj) is not None, rj); c.close()
    c, pg = abrir(b)
    it(pg, "I.E.plan.filter(p => p.d === 6).forEach(p => { delete p.lat; delete p.lng; p.lugar_id = null; }); I.pintar();"); dia(pg, 6)
    t = pg.inner_text('#dia'); hosp = it(pg, "return I.E.hoteles.filter(h => !h.borrado && h.lat != null).length")
    ok('día sin actividades con coordenadas: usa el hospedaje con coordenadas (si la demo lo trae) o no pinta distancia', ('your stay,' in t) if hosp else ('straight line' not in t), (hosp, t[-300:]))
    it(pg, "I.E.hoteles.forEach(h => { h.lat = null; h.lng = null; }); I.pintar();")
    ok('sin actividades ni hospedaje con coordenadas: sin distancia', 'straight line' not in pg.inner_text('#dia'))
    it(pg, "I.E.hoteles.forEach(h => { h.lat = 41.9; h.lng = 12.48; h.desde = 1; h.hasta = 99; }); I.pintar();")
    ok('con hospedaje con coordenadas: «from your stay, <hotel>»', re.search(r'in a straight line from your stay, ', pg.inner_text('#dia')) is not None, pg.inner_text('#dia')[-300:])
    c.close()

    print('2 · «Sin punto en el mapa»: una vez por actividad, con botón para agregarlo')
    for idioma, frase in [('en', 'No map point'), ('es', 'Sin punto en el mapa')]:
        c, pg = abrir(b, idioma=idioma); dia(pg, 3)
        sin = it(pg, "return I.E.plan.filter(p => p.d === 3 && !p.borrado && !p.lat && !p.lugar_id).length")
        n = pg.evaluate("t => (document.querySelector('#dia').innerText.match(new RegExp(t, 'gi')) || []).length", frase)
        ok(f'{idioma}: el aviso sale una vez por actividad sin punto ({sin} actividades, {n} avisos)', sin >= 1 and n == sin, (sin, n))
        ok(f'{idioma}: el paso anterior ya no repite «no travel time to… no map point»', pg.evaluate("document.querySelector('#dia .tramo.sin') === null"))
        if idioma == 'en':
            ok('el botón «Add a map point» está en el aviso', pg.locator('#dia .sin-mapa button', has_text='Add a map point').count() == sin)
            pg.locator('#dia .sin-mapa button').first.click(); pg.wait_for_timeout(500)
            ok('abre la edición de esa actividad con el cursor en la búsqueda del lugar', pg.evaluate("document.activeElement?.id") == 'fp-q' and pg.evaluate("!!document.querySelector('#dlg-f [name=lugar]')"), pg.evaluate("document.activeElement?.id"))
            foto(pg, 'sin_mapa_edicion')
        else:
            ok('es: el botón dice «Agregar punto en el mapa»', pg.locator('#dia .sin-mapa button', has_text='Agregar punto en el mapa').count() == sin)
        c.close()

    print('3 · después de aterrizar: «Migración y equipaje», sin ofertas; solo lo que sobra es tiempo libre')
    c, pg = abrir(b, idioma='es'); dia(pg, 3)
    filas = it(pg, "return [...document.querySelectorAll('#dia .libre-fila')].map(e => ({ cls: e.className, t: e.innerText, boton: !!e.querySelector('[data-hueco]') }))")
    ok('el hueco tras aterrizar dice «Migración y equipaje (deja 75 a 90 min)» y no ofrece agregar un plan', any('Migración y equipaje (deja 75 a 90 min)' in f['t'] and not f['boton'] and 'margen-aterrizaje' in f['cls'] for f in filas), filas)
    ok('y lo que sobra de ese margen sí se llama «Tiempo libre» (con su botón)', any('Tiempo libre' in f['t'] and f['boton'] for f in filas), filas)
    foto(pg, 'aterrizaje_es')
    it(pg, "I.E.plan.find(p => p.id === 'p3').h = '09:10'; I.pintar();")   # hueco de 75 min: todo margen, sin tiempo libre ni aviso de justo
    filas = it(pg, "return [...document.querySelectorAll('#dia .libre-fila.osv')].map(e => e.innerText)")
    ok('hueco corto: todo es margen y no hay «Tiempo libre» tras aterrizar', any('Migración y equipaje' in f for f in filas) and not any('Tiempo libre' in f for f in filas), filas)
    it(pg, "I.E.plan.find(p => p.id === 'p3').h = '08:45'; I.pintar();")   # 50 min: debajo del umbral de hueco, como hoy no se pinta fila
    c.close()
    c, pg = abrir(b, idioma='en'); dia(pg, 3)
    it(pg, "I.E.plan.find(p => p.id === 'p3').h = '08:55'; I.pintar();")   # hueco de 60 min: justo
    filas = it(pg, "return [...document.querySelectorAll('#dia .margen-aterrizaje.osv')].map(e => e.innerText)")
    ok('hueco de 60 min: margen completo y avisa que es justo', len(filas) == 1 and 'tight' in filas[0] and 'Until 08:55' in filas[0], filas)
    c.close()
    c, pg = abrir(b, idioma='en'); dia(pg, 6)
    filas = it(pg, "return [...document.querySelectorAll('#dia .libre-fila')].map(e => e.innerText)")
    ok('tras una actividad que no es vuelo, el hueco sigue siendo «Free time» como antes', any('Free time' in f for f in filas) and not any('Passport' in f for f in filas), filas)
    c.close()

    print('4 · con tres o más avisos (plegados en una línea «N más»), la primera actividad entra completa sobre la barra (2 tamaños × 2 idiomas)')
    CARGA = """(() => { const E = window.__it27.E;
      for (const h of E.hoteles) h.borrado = new Date().toISOString();
      const add = o => E.plan.push(Object.assign({ id: 'x' + E.plan.length, d: 3, quien: 'ambos' }, o));
      add({ h: '15:30', txt: 'Prueba choque A', dur_min: 120, lat: 41.9, lng: 12.48 }); add({ h: '16:00', txt: 'Prueba choque B', dur_min: 120, lat: 41.901, lng: 12.481 }); add({ h: '16:15', txt: 'Prueba choque C', dur_min: 60 });
      window.__it27.pintar(); })()"""
    MED = """(() => { const p = document.querySelector('#dia .hilo .paso, #dia .hilo .pasox'), t = document.querySelector('#tabs').getBoundingClientRect(), r = p.getBoundingClientRect();
      const h = p.querySelector('.h').getBoundingClientRect(), ti = p.querySelector('.cuerpo b, .cuerpo .quien-t, .cuerpo h3, .cuerpo').getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), tabs: Math.round(t.top), scroll: scrollY, hBottom: Math.round(h.bottom), tiBottom: Math.round(ti.bottom), nAvisos: document.querySelectorAll('#cab-dia .avisos .aviso').length, vis: [...document.querySelectorAll('#cab-dia .avisos .aviso')].map(x => x.innerText).join(' | '), compacto: !!document.querySelector('#cab-dia .avisos.compacto'), mas: document.querySelector('#cab-dia .avisos .liga')?.innerText || '' }; })()"""
    for idioma in ['en', 'es']:
        for W, H in [(360, 740), (390, 844)]:
            c, pg = abrir(b, W, H, idioma); dia(pg, 3); pg.evaluate(CARGA); pg.wait_for_timeout(500)
            m = pg.evaluate(MED)
            # Integrador (tercera calificación, P2 de Day): un encime real de ese día ya no se pliega; va solo, en la misma línea que «N más».
            ok(f'{idioma} {W}×{H}: avisos activos ≥ 3, todos dentro de «N más» salvo el encime real de ese día, que va en esa misma línea (la línea de hotel de arriba es lo único destacado; sin tarjeta de voto)', m['nAvisos'] == 1 and m['compacto'] and re.search(r'overlap|enciman|Possible repeat|Posible repetido', m['vis']) is not None and re.match(r'^[3-9]|\d\d', m['mas'] or '') is not None and pg.evaluate("!!document.querySelector('#cab-dia .antes-hotel')"), m)
            ok(f'{idioma} {W}×{H}: la hora y el título de la primera actividad se ven completos sin desplazar y terminan al menos 12 px por encima de la barra', m['scroll'] == 0 and m['bottom'] <= m['tabs'] - 12 and m['hBottom'] <= m['tabs'] - 12 and m['tiBottom'] <= m['tabs'] - 12, m)
            foto(pg, f'sobrecarga_{idioma}_{W}'); c.close()
    c, pg = abrir(b); dia(pg, 3)
    pos = pg.evaluate("(() => { const q = document.querySelector('#q-hj'), h = document.querySelector('#dia .hilo'); return !!q && !!h && (h.compareDocumentPosition(q) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0; })()")
    ok('el buscador sigue en Día, ahora debajo del plan', pos)
    ok('sin errores de consola', not pg.errs, pg.errs[:3]); c.close()
    b.close()
print(f'\nprueba_ola4_dia.py: {ok_n} pasan, {fallas} fallan'); raise SystemExit(1 if fallas else 0)
