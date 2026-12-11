#!/usr/bin/env python3
# Road to 9.0 · integrador: defectos que solo aparecieron al unir paquetes o en la tercera calificación (pantalla).
# Uso: BASE=http://localhost:PUERTO python3 scripts/prueba_p9_integrador.py   (sirve la raíz del repo; la app en /web/?demo)
import os, re, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8830'); bien = mal = 0
def ok(t, c, d=''):
    global bien, mal
    if c: bien += 1; print('  ok', t)
    else: mal += 1; print('  ✗', t, '|', str(d)[:400])
def abrir(b, idioma, ancho, alto, reloj):
    c = b.new_context(viewport={'width': ancho, 'height': alto}, service_workers='block'); c.clock.set_fixed_time(reloj)
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); pg.route(re.compile(r'https://(?!localhost).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(900)
    pg.evaluate("document.querySelector('#dias [data-d=\"3\"]').click()"); pg.wait_for_timeout(400)
    return c, pg
MONTAR = """([pares, grave]) => { const I = __it27; for (const h of I.E.hoteles) h.borrado = new Date().toISOString();
  for (let i = 0; i < pares; i++) { const hh = n => String(8 + n).padStart(2, '0');
    I.E.plan.push({ id: 'vq-a' + i, d: 3, h: hh(i) + ':00', quien: 'ambos', txt: 'Prueba A' + i, dur_min: 120, lat: 41.9 + i / 1000, lng: 12.48 });
    I.E.plan.push({ id: 'vq-b' + i, d: 3, h: hh(i) + ':30', quien: 'ambos', txt: 'Prueba B' + i, dur_min: 60, lat: 41.9005 + i / 1000, lng: 12.4805 }); }
  if (grave) { I.E.plan.push({ id: 'g-m', d: 3, h: '13:00', quien: 'ambos', txt: 'Museo grave', dur_min: 150, lat: 41.91, lng: 12.49 });
    I.E.plan.push({ id: 'g-p', d: 3, h: '14:00', quien: 'ambos', txt: 'Pizzeria grave', dur_min: 90, lat: 41.9103, lng: 12.4903 }); }
  I.pintar(); }"""
MED = """() => { const barra = document.querySelector('#tabs').getBoundingClientRect().top, p = document.querySelector('#dia .hilo .paso, #dia .hilo .pasox'), t = p && (p.querySelector('h3, .quien-t') || p);
  const av = [...document.querySelectorAll('#cab-dia .avisos .aviso')].filter(x => getComputedStyle(x).display !== 'none').map(x => x.innerText.trim().replace(/\\s+/g, ' ')), liga = document.querySelector('#cab-dia .avisos .liga');
  return { barra: Math.round(barra), tit: t ? Math.round(t.getBoundingClientRect().bottom + scrollY) : null, av, n: liga ? +liga.dataset.n : 0, texto: liga ? liga.innerText.trim() : '' }; }"""
RELOJES = {'144 días': '2031-12-11T12:00:00', '13 días': '2032-04-20T12:00:00'}
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for idioma in ('es', 'en'):
        for rl, reloj in RELOJES.items():
            for pares, grave in ((0, True), (3, False)):
                tot = {}
                for (w, h) in ((360, 740), (390, 844), (320, 480), (1100, 800)):
                    L = f'[{idioma} {rl} {w}×{h} pares={pares} grave={grave}]'
                    c, pg = abrir(b, idioma, w, h, reloj); pg.evaluate(MONTAR, [pares, grave]); pg.wait_for_timeout(600)
                    m = pg.evaluate(MED); tot[(w, h)] = len(m['av']) + m['n']
                    ok(f'{L} el contador «N avisos más» dice el mismo número que guarda', m['n'] == 0 or re.match(rf"{m['n']}\b", m['texto']) is not None, m)
                    if grave: ok(f'{L} el encime real de ese día está a la vista, no dentro de «N avisos más»', any(re.search(r'enciman|overlap|Posible repetido|Possible repeat', a, re.I) for a in m['av']), m)
                    if (w, h) in ((360, 740), (390, 844)): ok(f'{L} la primera actividad termina 12 px o más sobre la barra', m['tit'] is not None and m['tit'] <= m['barra'] - 12, m)
                    pg.evaluate('__it27.pintar()'); pg.wait_for_timeout(500); m2 = pg.evaluate(MED)
                    ok(f'{L} volver a pintar no cambia el total de avisos', len(m2['av']) + m2['n'] == tot[(w, h)], (m, m2))
                    c.close()
                ok(f'[{idioma} {rl} pares={pares} grave={grave}] el total de avisos del día es el mismo en los cuatro tamaños', len(set(tot.values())) == 1, tot)
    # Cuarta calificación de Day (D-N1): el aviso compacto se LEE. Se mide el texto visible, no el del DOM: el sentido («se enciman») va primero y, con nombres
    # cortos, cabe entero; con nombres largos lo que se corta es el final del segundo nombre. El contador corto conserva su nombre accesible completo.
    LEER = """() => { const av = document.querySelector('#cab-dia .avisos'), a = av?.querySelector('.aviso'), s = a?.querySelector('span:nth-child(2)'), l = av?.querySelector('.liga');
      if (!s) return null; const r = s.getBoundingClientRect(), rg = document.createRange(); rg.selectNodeContents(s.firstChild); let visto = '';
      for (let i = 0; i < s.textContent.length; i++) { rg.setStart(s.firstChild, i); rg.setEnd(s.firstChild, i + 1); const q = rg.getBoundingClientRect(); if (q.bottom <= r.bottom + 1 && q.right <= r.right + 1) visto += s.textContent[i]; }
      return { compacto: av.classList.contains('compacto'), txt: s.textContent, visto, cortado: s.scrollHeight > s.clientHeight + 1, alto: Math.round(a.getBoundingClientRect().height),
        liga: l?.innerText || '', ligaAria: l?.getAttribute('aria-label') || '', ligaAlto: l ? Math.round(l.getBoundingClientRect().height) : 0, sx: document.documentElement.scrollWidth - innerWidth }; }"""
    SEMBRAR = """([a, b]) => { const I = __it27; for (const h of I.E.hoteles) h.borrado = new Date().toISOString();
      I.E.plan.push({ id: 'le-a', d: 3, h: '12:00', quien: 'ambos', txt: a, dur_min: 120, lat: 41.9, lng: 12.48 }); I.E.plan.push({ id: 'le-b', d: 3, h: '12:30', quien: 'ambos', txt: b, dur_min: 120, lat: 41.95, lng: 12.5 }); I.pintar(); }"""
    NOMBRES = [('Prueba A0', 'Prueba A1', True), ('Galleria Borghese con visita guiada', 'Aperitivo en la terraza del Pincio', False)]
    for idioma in ['es', 'en']:
        for (w, h) in [(360, 740), (390, 844)]:
            for (na, nb, entero) in NOMBRES:
                L = f'[{idioma} {w}×{h} «{na[:14]}»]'
                c, pg = abrir(b, idioma, w, h, RELOJES['144 días']); pg.evaluate(SEMBRAR, [na, nb]); pg.wait_for_timeout(600)
                m = pg.evaluate(LEER)
                ok(f'{L} el aviso de encime está en la fila compacta', bool(m) and m['compacto'], m)
                if not m: c.close(); continue
                # vuelta10a (D-N5): con nombres largos el arreglo ES acortar cada nombre (dos palabras con contenido) para que quepan las dos horas; la expectativa vieja pedía el primer nombre entero.
                # Ahora pide: «Se enciman para…», el primer nombre (entero si es corto; al menos su primera palabra si se acortó), las dos horas y nada cortado.
                ok(f'{L} lo visible dice qué pasa y con qué: «Se enciman para…» y el primer nombre' + (' entero' if entero else ' (acortado a lo que quepa)'), re.match(r'(Se enciman para|They overlap for) [^:]+: ' + re.escape(na if entero else na.split()[0]), m['visto']) is not None, m)
                if entero: ok(f'{L} con nombres cortos el aviso se lee entero (nada cortado)', not m['cortado'] and m['visto'] == m['txt'], m)
                else: ok(f'{L} con nombres largos el aviso se lee sin cortar: las dos horas y el comienzo del segundo nombre', not m['cortado'] and m['visto'] == m['txt'] and '12:00-14:00' in m['visto'] and '12:30-14:30' in m['visto'] and nb.split()[0] in m['visto'], m)
                ok(f'{L} aviso y contador miden 44 px o más de alto y no hay desplazamiento horizontal', m['alto'] >= 44 and m['ligaAlto'] >= 44 and m['sx'] <= 0, m)
                ok(f'{L} el contador corto («N más») lleva el nombre accesible completo', re.match(r'\d+ (más|more)$', m['liga']) is not None and re.match(r'\d+ (avisos? más para este día|more alerts? for this day)$', m['ligaAria']) is not None, m)
                c.close()
    b.close()
print(f'{bien} bien, {mal} fallas'); sys.exit(1 if mal else 0)
