# Ola 2 · paquete C: del asesor de hoteles a «ya reservé». Corre en modo demo con candidatos ficticios inyectados (la demo no trae).
# Uso: BASE=http://localhost:8783 python3 scripts/prueba_ola2_hoteles.py   (FOTOS=carpeta para capturas a 390 px)
import os, re, json
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8783'); FOTOS = os.environ.get('FOTOS')
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:400])
def abrir(b, idioma='en', ancho=390, alto=844):
    c = b.new_context(viewport={'width': ancho, 'height': alto}, service_workers='block', device_scale_factor=2)
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    pg.route(re.compile(r'https://(?!localhost).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo&asistente'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(1000)
    return c, pg, errs
def tab(pg, t): pg.evaluate(f"document.querySelector('#tabs [data-t=\"{t}\"]')?.click()"); pg.wait_for_timeout(450)
def foto(pg, nombre, sel=None):
    if not FOTOS: return
    os.makedirs(FOTOS, exist_ok=True)
    if sel: pg.evaluate("s=>document.querySelector(s)?.scrollIntoView({block:'start'})", sel); pg.wait_for_timeout(300)
    pg.screenshot(path=os.path.join(FOTOS, nombre + '.png'))
CANDIDATOS = """(() => {
  const L = window.__it27.E.lugares;
  const base = { tipo: 'hotel', ciudad: 'Roma', borrado: null };
  L.push({ ...base, id: 'hxa', nombre: 'Hotel Prueba Uno', direccion: 'Via di prova 5', lat: 41.8990, lng: 12.4770, hotel: { noches: [3, 4, 5, 6], nivel: 'medio', zona: 'Centro', web_oficial: 'https://example.com/uno', llegada: { lat: 41.9009, lng: 12.5018, nombre: 'Termini', tipo: 'estacion' } } });
  L.push({ ...base, id: 'hxb', nombre: 'Hotel Prueba Dos', direccion: '', lat: 41.9100, lng: 12.4900, hotel: { noches: [3, 4, 5, 6], nivel: 'medio', zona: 'Norte' } });
  const P = window.__it27.E.plan;
  const f = (id, d, h, quien, txt, lat, lng) => P.push({ id, d, h, quien, txt, lat, lng, borrado: null });
  f('qa1', 4, '10:00', 'ambos', 'Museo de prueba', 41.9020, 12.4800); f('qa2', 4, '15:00', 'osv', 'Paseo de Teo', 41.9040, 12.4860);
  f('qa3', 5, '11:00', 'lau', 'Tienda de Mia', 41.8960, 12.4790); f('qa4', 5, '16:00', 'ambos', 'Cena de prueba', 41.9000, 12.4830);
  f('qa5', 6, '10:00', 'osv', 'Jardin de prueba', 41.9060, 12.4820); f('qa6', 6, '12:00', 'lau', 'Taller de Mia', 41.8990, 12.4850);
  window.__it27.pintar();
})()"""
ABRIR_ASESOR = "(() => { const d = document.querySelector('#d-elegir-hotel'); d.open = true; })()"
with sync_playwright() as pw:
    b = pw.chromium.launch()
    print('Asesor de hoteles (inglés)')
    c, pg, errs = abrir(b); pg.evaluate(CANDIDATOS); tab(pg, 'mas'); pg.evaluate("document.querySelector('#t-mas [data-sub=stays]').click()"); pg.wait_for_timeout(400); pg.evaluate(ABRIR_ASESOR); pg.wait_for_timeout(600)
    n = pg.evaluate("document.querySelectorAll('#hoteles-eval .he-card').length")
    ok('el asesor pinta las dos tarjetas de candidatos', n == 2, n)
    # B14a
    car = pg.evaluate("[...document.querySelectorAll('#hoteles-eval .he-fila')].map(f => f.innerText).find(t => /By lane/i.test(t)) || ''")
    html = pg.evaluate("[...document.querySelectorAll('#hoteles-eval .he-fila')].map(f => f.innerHTML).find(t => /By lane/i.test(t)) || ''")
    ok('B14a: los tiempos por carril salen separados (no «minTeo:»)', car != '' and not re.search(r'min[A-Za-z]', car.replace('\n', '')) and ';' in car, car)
    ok('B14a: cada carril va en su propio elemento, con separador', html.count('he-lane') >= 2 and 'he-sep' in html, html[:300])
    # B14b
    todo = pg.evaluate("document.querySelector('#hoteles-eval').innerText")
    ok('B14b: el día de llegada (aeropuerto) no se rotula «Excursion day»; una excursión real (día 6) sí', not re.search(r'Excursion day \(day 3\)', todo) and 'Excursion day (day 6)' in todo, todo[-900:])
    # B14c
    tit = pg.evaluate("document.querySelector('#hoteles-eval h2')?.innerText || ''")
    ok('B14c: la ciudad del título sale en inglés (Rome)', 'Rome' in tit and 'Roma' not in tit, tit)
    # botón Booking con fechas se conserva
    ok('el botón «Search with dates» sigue en cada tarjeta', pg.evaluate("document.querySelectorAll('#hoteles-eval .he-card a.he-btn').length") >= 2 and 'Search with dates' in todo, todo[-300:])
    # B14d
    bt = pg.evaluate("[...document.querySelectorAll('#hoteles-eval .he-mio')].map(b => ({ t: b.innerText, a: b.getAttribute('aria-label'), h: Math.round(b.getBoundingClientRect().height) }))")
    ok('B14d: cada tarjeta tiene «This is my hotel», con nombre accesible y 44 px', len(bt) == 2 and all(x['t'] == 'This is my hotel' and 'Hotel Prueba' in x['a'] and x['h'] >= 44 for x in bt), bt)
    foto(pg, 'c_asesor_390', '#d-elegir-hotel')
    pg.evaluate("document.querySelector('#hoteles-eval [data-he-nombre=\"Hotel Prueba Uno\"]').click()"); pg.wait_for_timeout(600)
    f = pg.evaluate("(() => { const f = document.querySelector('#dlg-f'); if (!f) return null; const g = n => f.elements[n]?.value; return { nombre: g('nombre'), dir: g('direccion'), ciudad: g('ciudad'), desde: g('desde'), hasta: g('hasta'), abierto: document.querySelector('#dlg')?.open }; })()")
    ok('el formulario de hotel abre ya lleno (nombre, dirección, ciudad, noches)', f and f['abierto'] and f['nombre'] == 'Hotel Prueba Uno' and f['dir'] == 'Via di prova 5' and f['ciudad'] == 'Roma' and f['desde'] == '3' and int(f['hasta']) > 3, f)
    foto(pg, 'c_formulario_390')
    antes = pg.evaluate("window.__it27.E.hoteles.length")
    pg.evaluate("document.querySelector('#dlg-f button.prim, #dlg-f button[value=ok], #dlg-f button[value=si]')?.click()"); pg.wait_for_timeout(300)
    if pg.evaluate("window.__it27.E.hoteles.length") == antes:  # un aviso de noches encimadas pide un segundo toque
        pg.evaluate("document.querySelector('#dlg-f button.prim, #dlg-f button[value=ok], #dlg-f button[value=si]')?.click()"); pg.wait_for_timeout(500)
    hs = pg.evaluate("window.__it27.E.hoteles.filter(h => h.nombre === 'Hotel Prueba Uno').map(h => ({ nombre: h.nombre, dir: h.direccion, lat: h.lat, lng: h.lng, desde: h.desde, hasta: h.hasta, ciudad: h.ciudad }))")
    ok('guardar sin teclear nada crea el hotel con nombre, dirección, noches y coordenadas del asesor', len(hs) == 1 and hs[0]['lat'] == 41.899 and hs[0]['lng'] == 12.477 and hs[0]['dir'] == 'Via di prova 5' and hs[0]['desde'] == 3, hs)
    ok('sin errores de página', not errs, errs)
    c.close()
    print('Asesor (español)')
    c, pg, errs = abrir(b, 'es'); pg.evaluate(CANDIDATOS); tab(pg, 'mas'); pg.evaluate("document.querySelector('#t-mas [data-sub=stays]').click()"); pg.wait_for_timeout(400); pg.evaluate(ABRIR_ASESOR); pg.wait_for_timeout(600)
    ok('título y botón en español', 'Roma' in pg.evaluate("document.querySelector('#hoteles-eval h2').innerText") and pg.evaluate("document.querySelector('#hoteles-eval .he-mio')?.innerText") == 'Este es mi hotel')
    c.close()
    print('Pendientes · una sola repetición del par')
    c, pg, errs = abrir(b); tab(pg, 'falta')
    r = pg.evaluate("(() => { const g = document.querySelector('.hotel-grupo'); const todos = [...document.querySelectorAll('#app button[data-a=\"hotel\"]')]; const vis = todos.filter(b => b.checkVisibility()); return { grupo: g ? g.querySelector('summary').innerText : null, abierto: g?.open, botones: todos.length, visibles: vis.length }; })()")
    ok('Pendientes: una fila «Hotels: N cities» (ola 4: «N more cities» cuando una ciudad ya va destacada en «First up») y ningún par de botones visible repetido', r['grupo'] and re.match(r'(Hotels: \d+ cities|\d+ more cities)', r['grupo']) and r['visibles'] <= 1, r)
    foto(pg, 'c_pendientes_cerrado_390')
    pg.evaluate("document.querySelector('.hotel-grupo').open = true"); pg.wait_for_timeout(300)
    r2 = pg.evaluate("(() => { const g = document.querySelector('.hotel-grupo'); return { filas: g.querySelectorAll('.hotel-fila').length, pares: g.querySelectorAll('button[data-a=\"hotel-ya\"]').length, h: Math.round(g.querySelector('summary').getBoundingClientRect().height) }; })()")
    ok('abierta, la fila lista cada ciudad con su par de botones', r2['filas'] >= 2 and r2['pares'] == r2['filas'] and r2['h'] >= 44, r2)
    foto(pg, 'c_pendientes_abierto_390')
    pg.evaluate("document.querySelector('.hotel-grupo button[data-a=\"hotel-ya\"]').click()"); pg.wait_for_timeout(500)
    ok('«I already booked» dentro de la fila sigue abriendo el buscador', pg.evaluate("!!document.querySelector('#bh-q')"))
    ok('sin errores de página', not errs, errs)
    c.close(); b.close()
print(f'\n{ok_n} bien, {fallas} mal'); raise SystemExit(1 if fallas else 0)
