# Vuelta 5d · D-R1: en cualquier día de la demo la hora y el título de la primera actividad (y, si esa fila es el traslado, la fila completa con hora,
# ruta y boleto) terminan al menos 12 px sobre la barra de pestañas, sin desplazar la página, a 360×740 y 390×844.
# Por omisión: días de cambio de ciudad, el primero, el último y dos normales, con los 5 relojes. COMPLETA=1: los 16 días.
# BASE=http://localhost:<puerto> nice -n 15 python3 scripts/prueba_p9_vuelta5d.py
import os, re, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8845')
RELOJES = {'144': '2031-12-11T12:00:00', '30': '2032-04-03T12:00:00', '13': '2032-04-20T12:00:00', '3': '2032-04-30T12:00:00', '1': '2032-05-02T12:00:00'}
OK = FAL = 0
def ok(n, c, d=''):
    global OK, FAL
    if c: OK += 1
    else: FAL += 1; print('FALLA', n, d)
MED = """(() => {
  const barra = document.querySelector('#tabs').getBoundingClientRect().top, p = document.querySelector('#dia .hilo .paso, #dia .hilo .pasox');
  if (!p) return { sin: true, dx: document.documentElement.scrollWidth > innerWidth + 1, scroll: scrollY };
  const t = p.querySelector('h3, .quien-t') || p, h = p.querySelector('.h'), tr = p.matches('.tras-fila');
  const fin = e => Math.round(e.getBoundingClientRect().bottom + scrollY);
  return { barra: Math.round(barra), tit: fin(t), hora: h ? (() => { const r = document.createRange(); r.selectNodeContents(h); return fin(r); })() : null, fila: fin(p), tr, txt: p.innerText.replace(/\\s+/g, ' ').trim(),
    dx: document.documentElement.scrollWidth > innerWidth + 1, scroll: scrollY };
})()"""
def abrir(b, idioma, w, h, reloj, yo):
    c = b.new_context(viewport={'width': w, 'height': h}, service_workers='block'); c.clock.set_fixed_time(reloj)
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:150]))
    pg.route(re.compile(r'https://(?!localhost).*'), lambda r: r.abort())
    pg.goto(f"{BASE}/web/?demo" + (f"&yo={yo}" if yo else '')); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(700)
    return c, pg, errs
def correr():
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        c, pg, _ = abrir(b, 'es', 360, 740, RELOJES['13'], None)
        dias = [int(x) for x in pg.evaluate("[...document.querySelectorAll('#dias [data-d]')].map(x => x.dataset.d)")]
        cambio = sorted({t['d'] for t in pg.evaluate("__it27.E.traslados.map(t => ({ d: t.d }))")})
        c.close()
        ok('D-R1 la demo tiene 16 días y al menos un día de cambio', len(dias) == 16 and len(cambio) >= 1, (dias, cambio))
        elegidos = dias if os.environ.get('COMPLETA') else sorted(set(cambio + [dias[0], dias[-1], dias[len(dias) // 3], dias[len(dias) // 2]]))
        n = 0
        for rl, reloj in RELOJES.items():
            for idioma in ('es', 'en'):
                for yo in (None, 'lau'):
                    for (w, h) in ((360, 740), (390, 844)):
                        c, pg, errs = abrir(b, idioma, w, h, reloj, yo)
                        for d in elegidos:
                            pg.evaluate(f"document.querySelector('#dias [data-d=\"{d}\"]').click()"); pg.wait_for_timeout(250)
                            m = pg.evaluate(MED); n += 1
                            nom = f'[{rl}d {idioma} {w}x{h} {yo or "osv"} día {d}]'
                            ok(f'{nom} D-R1 sin desborde horizontal ni desplazamiento', not m['dx'] and m['scroll'] == 0, m)
                            if m.get('sin'): continue
                            ok(f'{nom} D-R1 título de la primera actividad 12 px sobre la barra', m['tit'] <= m['barra'] - 12, m)
                            if m['hora'] is not None: ok(f'{nom} D-R1 hora de la primera actividad 12 px sobre la barra', m['hora'] <= m['barra'] - 12, m)
                            if m['tr']:
                                ok(f'{nom} D-R1 traslado: fila completa sobre la barra', m['fila'] <= m['barra'] - 12, m)
                                # v52: desde v51 (V3 del dueño) la falta de boleto se dice solo en Pendientes; en el Día el traslado lleva hora y ruta, y «boleto listo» solo si lo hay
                                hs = re.search(r'\d\d:\d\d', m['txt'])
                                bol = pg.evaluate("([d, h]) => { const t = (window.__it27.E.traslados || []).filter(x => x.d === d && !x.borrado && (!h || x.sale === h)); return t.length ? !!t[0].boleto : null; }", [d, hs.group(0) if hs else None])
                                ok(f'{nom} D-R1 traslado: con hora y ruta', hs and '→' in m['txt'], m['txt'])
                                if bol: ok(f'{nom} D-R1 traslado con boleto: dice «boleto listo / ticket ready»', re.search(r'boleto listo|ticket ready', m['txt']), m['txt'])
                                else: ok(f'{nom} D-R1 traslado sin boleto: el Día no dice «falta el boleto / ticket missing» (eso va en Pendientes)', not re.search(r'falta el boleto|ticket (is )?missing|sin boleto|no ticket', m['txt'], re.I), m['txt'])
                        ok(f'[{rl}d {idioma} {w}x{h} {yo or "osv"}] D-R1 0 errores de página', not errs, errs)
                        c.close()
        print(f'casos medidos: {n}')
        # Los pasos de la cadena siguen a un toque, y al agrandar la pantalla la cabecera vuelve a su forma completa.
        c, pg, errs = abrir(b, 'es', 360, 740, RELOJES['13'], None)
        pg.evaluate(f"document.querySelector('#dias [data-d=\"{cambio[0]}\"]').click()"); pg.wait_for_timeout(400)
        ok('D-R1 cadena corta con botón «Ver pasos»', pg.evaluate("!!document.querySelector('.cadena-cambio.corta .cc-mas')"))
        h0 = pg.evaluate("document.querySelector('.cadena-cambio').getBoundingClientRect().height")
        pg.click('.cc-mas'); pg.wait_for_timeout(200)
        ok('D-R1 «Ver pasos» abre la cadena completa', pg.evaluate("document.querySelector('.cc-mas').getAttribute('aria-expanded')") == 'true' and pg.evaluate("document.querySelector('.cadena-cambio').getBoundingClientRect().height") > h0 + 60)
        pg.click('.cc-mas'); pg.wait_for_timeout(200)
        pg.set_viewport_size({'width': 390, 'height': 1000}); pg.wait_for_timeout(500)
        ok('D-R1 al agrandar la pantalla sin necesidad la cadena vuelve completa y la portada también', pg.evaluate("!document.querySelector('.cadena-cambio.corta') && !document.querySelector('#portada.corta')"))
        pg.set_viewport_size({'width': 360, 'height': 740}); pg.wait_for_timeout(500)
        m = pg.evaluate(MED)
        ok('D-R1 al volver a 360×740 se vuelve a compactar y cabe', m['fila'] <= m['barra'] - 12, m)
        # Pantalla ancha (barra arriba): no se toca nada.
        c2, pg2, _ = abrir(b, 'es', 1100, 800, RELOJES['13'], None)
        pg2.evaluate(f"document.querySelector('#dias [data-d=\"{cambio[0]}\"]').click()"); pg2.wait_for_timeout(400)
        ok('D-R1 en pantalla ancha no se compacta nada', pg2.evaluate("!document.querySelector('.cadena-cambio.corta') && !document.querySelector('#portada.corta')"))
        # En viaje (reloj en el viaje): la cabecera es otra y no se toca.
        c3, pg3, e3 = abrir(b, 'es', 360, 740, '2032-05-07T08:00:00', None)
        pg3.wait_for_timeout(500)
        ok('D-R1 en viaje no se toca la cabecera', pg3.evaluate("document.querySelector('#cab-dia').classList.contains('en-viaje') && !document.querySelector('.cc-mas') && !document.querySelector('#portada.corta')"))
        ok('D-R1 en viaje 0 errores', not e3, e3)
        b.close()
correr()
print(f'{OK} pasan, {FAL} fallan'); sys.exit(1 if FAL else 0)
