# Road to 9.0 · s_vuelta9b: cabecera al 200 % (N14), barra «Servidor no disponible» (N16), Comer (N15), Día de traslado (N17),
# aviso de tiempo con la barra (N10) y P3 (horas, «sin costo», «Saltar»). Demo, sin servidor ni modelo.
# Correr: BASE=http://localhost:8864 nice -n 15 python3 scripts/prueba_p9_vuelta9b.py [N14 N15 N16 N17 N10 P3]
import os, re, sys, datetime
sys.path.insert(0, os.path.dirname(__file__))
from playwright.sync_api import sync_playwright
import p9_vuelta7a_lib as L

SOLO = set(sys.argv[1:])
res = []
def ok(n, c, extra=''):
    res.append((n, bool(c))); print(('  ok ' if c else '  FALLA ') + n + ('' if c else f'   {str(extra)[:600]}'), flush=True)
def quiere(k): return not SOLO or k in SOLO

# Rectángulos de la cabecera: ningún par se solapa (más de 2,5 px en ambos ejes), Cuenta y Asistente alcanzables, sin desplazamiento lateral.
JS_CAB = r"""() => {
  const q = [...document.querySelectorAll('header .marca>.app img, header h1, header #sub, header #yo, header #h-as, header #offline, header #pendientes')]
    .filter(e => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || e.hidden) return false; if (e.tagName === 'IMG' && e.offsetParent === null) return false; return r.width > 0 && r.height > 0; });
  const R = q.map(e => { const r = e.getBoundingClientRect(); return { n: e.tagName + (e.id ? '#' + e.id : ''), l: r.left, t: r.top, r: r.right, b: r.bottom }; });
  const ov = [];
  for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const a = R[i], b = R[j]; if (a.l < b.r - 2.5 && b.l < a.r - 2.5 && a.t < b.b - 2.5 && b.t < a.b - 2.5) ov.push(a.n + ' x ' + b.n); }
  const alc = s => { const b = document.querySelector(s); if (!b) return null; const r = b.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return e === b || b.contains(e); };
  const of = document.querySelector('#offline:not([hidden])'), ob = of && of.querySelector('button');
  const obr = ob && ob.getBoundingClientRect();
  const sub = document.querySelector('#sub');
  return { ov, yo: alc('#yo'), as: alc('#h-as'), ob: ob ? alc('#offline button') : null, obh: obr ? Math.round(obr.height) : null,
    barra: of ? { pos: getComputedStyle(of).position, h: Math.round(of.getBoundingClientRect().height), corta: of.scrollHeight > of.clientHeight + 1 } : null,
    hs: document.documentElement.scrollWidth - document.documentElement.clientWidth, sub: sub ? sub.innerText : '' };
}"""

def abrir(b, idi, w, rol, fecha=None, alto=700, extra='&asistente'):
    c = b.new_context(timezone_id='America/Toronto', viewport={'width': w, 'height': alto}, service_workers='block')
    c.add_init_script(f"localStorage['it27-bienvenida-{rol}']='1'; localStorage['it27-idioma']='{idi}'; localStorage['it27d-idioma']='{idi}'")
    pg = c.new_page(); pg.route(L._BLOQ, lambda r: r.abort())
    if fecha: pg.clock.set_fixed_time(fecha)
    pg.goto(f'{L.BASE}/web/?demo{extra}' + ('&yo=lau' if rol == 'lau' else '')); pg.wait_for_selector('#app:not([hidden])', timeout=20000); pg.wait_for_timeout(900)
    return c, pg

def cabecera_ok(pg):
    pg.evaluate('scrollTo(0,0)'); r = pg.evaluate(JS_CAB)
    bad = bool(r['ov']) or r['yo'] is False or r['as'] is False or r['hs'] > 0 or r['ob'] is False
    return not bad, r

def poner_barra(c, pg):
    # la demo enseña el texto de la barra sin su botón: se le pone el mismo botón que pinta `pintaOffline` con servidor real
    c.set_offline(True); pg.evaluate("window.dispatchEvent(new Event('offline'))"); pg.wait_for_timeout(500)
    pg.evaluate("""() => { const o = document.querySelector('#offline'); if (!o || o.hidden) return; const t = document.createElement('span'); t.textContent = 'Servidor no disponible (tu señal parece bien): mostrando lo guardado a las 11:14 p.m.';
      const b = document.createElement('button'); b.type = 'button'; b.className = 'liga r9-reintentar-barra'; b.textContent = 'Reintentar'; o.replaceChildren(t, b); }""")
    pg.wait_for_timeout(200)

FECHAS = {'1 dígito': datetime.datetime(2032, 4, 25, 12, 0), '2 dígitos': datetime.datetime(2032, 3, 8, 12, 0), '3 dígitos': datetime.datetime(2032, 1, 22, 12, 0), 'en viaje': datetime.datetime(2032, 5, 7, 12, 0)}  # Integrador (11-dic): fechas de la demo (su viaje es en 2032); con 2027 la cuenta salía de cuatro cifras y «en viaje» no lo era
COMBOS = (('es', 'osv'), ('en', 'lau'))

with sync_playwright() as p:
    b = p.chromium.launch()
    if quiere('N14'):
        print('N14 cabecera sin solapes')
        for idi, rol in COMBOS:
            for w in (180, 190, 195, 220, 240, 260, 280, 300, 320):
                c, pg = abrir(b, idi, w, rol); bien, r = cabecera_ok(pg); ok(f'N14 {idi}/{rol} {w}px: ningún par de la cabecera se solapa', bien, r); c.close()
        for nom, f in FECHAS.items():
            for idi, rol in COMBOS:
                for w in (180, 195, 260, 320):
                    c, pg = abrir(b, idi, w, rol, f); bien, r = cabecera_ok(pg); ok(f'N14 {idi}/{rol} {w}px, {nom} ({r["sub"]}): sin solapes', bien, r); c.close()
    if quiere('N14') or quiere('N14p'):
        for idi, rol in COMBOS:
            for w in (180, 260):
                c, pg = abrir(b, idi, w, rol)
                pantallas = [('dia', lambda: L._tab(pg, 'dia')), ('falta', lambda: L._tab(pg, 'falta')), ('comer', lambda: L._tab(pg, 'comer')), ('gastos', lambda: L._tab(pg, 'gastos')), ('trip', lambda: (L._tab(pg, 'mas'), pg.locator('#t-mas [data-volver]').count() and pg.click('#t-mas [data-volver]')))]
                pantallas += [('trip:' + s, (lambda s=s: L._sub(pg, s))) for s in ('stays', 'transport', 'reservas', 'juntos', 'moverse', 'docs', 'actividad')]
                pantallas += [('cuenta', lambda: (pg.click('#yo'), pg.wait_for_selector('#t-cuenta #d-mis-datos'))), ('asistente', lambda: (L._tab(pg, 'dia'), pg.click('#h-as'), pg.wait_for_timeout(500)))]
                for nom, ir in pantallas:
                    ir(); pg.wait_for_timeout(250); bien, r = cabecera_ok(pg)
                    if nom == 'asistente': bien = not r['ov'] and r['hs'] == 0  # con el diálogo abierto Cuenta y Asistente quedan bajo el fondo del diálogo a propósito
                    ok(f'N14 {idi}/{rol} {w}px en «{nom}»: sin solapes', bien, r)
                    if nom == 'asistente' and pg.locator('#dlg[open]').count(): pg.keyboard.press('Escape')
                c.close()

    if quiere('N16'):
        print('N16 barra «Servidor no disponible»')
        for idi, rol, ws in (('es', 'osv', range(180, 410, 10)), ('en', 'lau', (180, 220, 260, 280, 300, 320, 340, 360))):
            for w in ws:
                c, pg = abrir(b, idi, w, rol); poner_barra(c, pg); pg.evaluate('scrollTo(0,0)'); pg.wait_for_timeout(150)
                bien, r = cabecera_ok(pg)
                ok(f'N16 {idi} {w}px: ningún control tapado ni solapado con la barra puesta', bien and r['barra'] is not None, r)
                ok(f'N16 {idi} {w}px: «Reintentar» alcanzable y de 44 px de alto', r['ob'] is True and (r['obh'] or 0) >= 44, r)
                ok(f'N16 {idi} {w}px: la barra se lee completa (sin recorte)', r['barra'] and not r['barra']['corta'], r)
                if w <= 340: ok(f'N16 {idi} {w}px: hasta 340 px la barra va en el flujo', r['barra'] and r['barra']['pos'] == 'static', r)
                c.close()

    if quiere('N15'):
        print('N15 Comer a 180-195 px')
        for idi, rol in COMBOS:
            for w in (180, 190, 195):
                c, pg = abrir(b, idi, w, rol)
                for d in (3, 4, 10):
                    pg.evaluate(f"sessionStorage.setItem('it27-dia-d-osv','{d}');sessionStorage.setItem('it27-dia-d-lau','{d}')")
                    L._tab(pg, 'dia'); pg.evaluate(f"document.querySelector('#dias [data-d=\"{d}\"]')?.click()"); pg.wait_for_timeout(250)
                    L._tab(pg, 'comer'); L._abrir_details(pg)
                    ok(f'N15 {idi}/{rol} {w}px Comer día {d}: ningún bloque de texto bajo 60 px', not pg.evaluate(L.JS_ESTRECHOS, 60), pg.evaluate(L.JS_ESTRECHOS, 60)[:3])
                    ok(f'N15 {idi}/{rol} {w}px Comer día {d}: sin desplazamiento lateral', not pg.evaluate('document.documentElement.scrollWidth > document.documentElement.clientWidth + 1'))
                    if d == 3 and pg.locator('#t-comer [data-acc=proponer]').count():
                        pg.evaluate("document.querySelector('#t-comer [data-acc=proponer]').click()"); pg.wait_for_timeout(400); L._abrir_details(pg)
                        ok(f'N15 {idi}/{rol} {w}px formulario de candidata abierto: sin bloques bajo 60 px', not pg.evaluate(L.JS_ESTRECHOS, 60), pg.evaluate(L.JS_ESTRECHOS, 60)[:3])
                        pg.keyboard.press('Escape'); pg.wait_for_timeout(250)
                c.close()

    if quiere('N17'):
        print('N17 Día de traslado a 180-195 px')
        for idi, rol in COMBOS:
            for w in (180, 190, 195):
                c, pg = abrir(b, idi, w, rol)
                pg.evaluate("sessionStorage.setItem('it27-dia-d-osv','7');sessionStorage.setItem('it27-dia-d-lau','7')")
                L._tab(pg, 'dia'); pg.evaluate("document.querySelector('#dias [data-d=\"7\"]')?.click()"); pg.wait_for_timeout(400); L._abrir_details(pg)
                ok(f'N17 {idi}/{rol} {w}px día 7: ningún bloque de texto bajo 60 px', not pg.evaluate(L.JS_ESTRECHOS, 60), pg.evaluate(L.JS_ESTRECHOS, 60)[:3])
                anch = pg.evaluate("""() => { const s = document.querySelector('#d-boletos > summary'); if (!s) return null; const rg = document.createRange(); rg.selectNodeContents(s.firstChild); const r = rg.getBoundingClientRect(); return Math.round(r.width); }""")
                ok(f'N17 {idi}/{rol} {w}px el título «Boletos en este teléfono» tiene al menos 60 px de ancho', anch is not None and anch >= 60, anch)
                cort = pg.evaluate("""() => [...document.querySelectorAll('#portada .pt-fecha b')].filter(e => e.scrollWidth > e.clientWidth + 1 || getComputedStyle(e).textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth).map(e => e.innerText)""")
                ok(f'N17 {idi}/{rol} {w}px el título del día se lee completo (sin «…»)', not cort, cort)
                c.close()

    if quiere('N10'):
        print('N10 aviso de tiempo con la barra')
        for idi, rol in COMBOS:
            c, pg = abrir(b, idi, 390, rol, alto=800); L._tab(pg, 'dia'); pg.evaluate("document.querySelector('#dias [data-d=\"3\"]')?.click()"); pg.wait_for_timeout(400)
            sano = pg.evaluate("document.querySelector('#t-dia').innerText")
            ok(f'N10 {idi}/{rol} 390x800 sin barra (control): el aviso del aterrizaje se ve', re.search(r'quedan solo 40|only 40 minutes', sano), sano[:300])
            poner_barra(c, pg)
            pg.evaluate("document.querySelector('#dias [data-d=\"4\"]')?.click()"); pg.wait_for_timeout(300); pg.evaluate("document.querySelector('#dias [data-d=\"3\"]')?.click()"); pg.wait_for_timeout(600)
            t = pg.evaluate("document.querySelector('#t-dia').innerText")
            ok(f'N10 {idi}/{rol} 390px con la barra: el aviso del aterrizaje sigue visible', re.search(r'quedan solo 40|only 40 minutes', t), t[:500])
            c.close()

    if quiere('P3'):
        print('P3 horas, «sin costo» y «Saltar»')
        for idi, rol in COMBOS:
            for w in (180, 195):
                c, pg = abrir(b, idi, w, rol)
                for d in (3, 7):
                    pg.evaluate(f"sessionStorage.setItem('it27-dia-d-osv','{d}');sessionStorage.setItem('it27-dia-d-lau','{d}')")
                    L._tab(pg, 'dia'); pg.evaluate(f"document.querySelector('#dias [data-d=\"{d}\"]')?.click()"); pg.wait_for_timeout(300)
                    partidas = pg.evaluate("""() => [...document.querySelectorAll('.paso .h, .pasox .h')].filter(e => e.getBoundingClientRect().width > 0).filter(e => { const rg = document.createRange(); rg.selectNodeContents(e); return new Set([...rg.getClientRects()].map(q => Math.round(q.top))).size > 1; }).map(e => e.innerText)""")
                    ok(f'P3 {idi}/{rol} {w}px día {d}: ninguna hora se parte en dos renglones', not partidas, partidas)
                L._tab(pg, 'gastos'); L._abrir_details(pg)
                fuera = pg.evaluate("""() => { const W = document.documentElement.clientWidth; return [...document.querySelectorAll('main *')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && !e.closest('.sr') && (r.right > W + .5 || r.left < -.5); }).map(e => e.tagName + ':' + (e.innerText || '').slice(0, 20)); }""")
                ok(f'P3 {idi}/{rol} {w}px Gastos: nada sobresale de la ventana («sin costo»)', not fuera, fuera[:4])
                c.close()
        for w in (180, 190, 195, 220, 260):
            c, pg = abrir(b, 'es', w, 'osv')
            ok(f'P3 {w}px «Saltar al contenido» queda fuera de pantalla', pg.evaluate("document.querySelector('.salto').getBoundingClientRect().bottom") <= 0, pg.evaluate("document.querySelector('.salto').getBoundingClientRect().bottom"))
            c.close()
    b.close()
mal = [n for n, c in res if not c]
print(f'\n{"FALLAN " + str(len(mal)) + " de " + str(len(res)) if mal else "ok " + str(len(res))}')
sys.exit(1 if mal else 0)
