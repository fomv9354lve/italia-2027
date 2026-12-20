# Tercera revisión externa del 9-dic-2026 (sobre el sitio publicado): lo que se corrigió y se puede comprobar en la demo.
# Tira de días que dejaba ver el texto de abajo · pines encimados o recortados en el mapa · cuenta regresiva que bajaba un día
# a media tarde · restos del viaje en el teléfono después de cerrar sesión.
# Correr SOLO: python3 scripts/prueba_ronda3.py   (BASE=... para otra dirección)
import os, re, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8728')
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:300])
def abrir(b, ancho=390, alto=844, reloj=None, zona='America/Monterrey', mapa=False):
    c = b.new_context(viewport={'width': ancho, 'height': alto}, service_workers='block', timezone_id=zona)
    c.add_init_script("localStorage['it27-idioma']='en'; localStorage['it27-bienvenida-osv']='1'")
    pg = c.new_page()
    if reloj: pg.clock.set_fixed_time(reloj)
    if not mapa: pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo&asistente'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(2500 if mapa else 1000)
    return c, pg
with sync_playwright() as pw:
    b = pw.chromium.launch()
    print('Tira de días · el fondo ya no se vuelve transparente')
    c, pg = abrir(b); pg.evaluate("window.scrollTo(0, 700)"); pg.wait_for_timeout(300)
    r = pg.evaluate("""() => { const d = document.querySelector('#dias'), cs = getComputedStyle(d), a = getComputedStyle(d, '::after');
      const alfa = +(cs.backgroundColor.match(/rgba?\\(([^)]+)\\)/)[1].split(',')[3] ?? 1);
      return { mascara: cs.maskImage || cs.webkitMaskImage, alfa, capa: a.position + ' ' + a.width, capa_mascara: a.maskImage || a.webkitMaskImage }; }""")
    ok('la tira no lleva máscara y su fondo es opaco; el desvanecido vive en una capa propia', r['mascara'] in ('none', '') and r['alfa'] >= .9 and r['capa'].startswith('sticky') and 'gradient' in r['capa_mascara'], r)
    ult = pg.evaluate("""() => { const d = document.querySelector('#dias'); d.scrollLeft = d.scrollWidth; const u = [...d.querySelectorAll('button')].pop().getBoundingClientRect(), t = d.getBoundingClientRect(); return Math.round(t.right - u.right); }""")
    ok('al llegar al final, el último día queda completo fuera del desvanecido', ult >= 36, f'{ult} px libres a la derecha')
    c.close()

    print('Mapa · todos los pines se leen')
    for ancho, alto in ((390, 844), (1280, 800)):
        c, pg = abrir(b, ancho, alto, mapa=True); malos = []; total = 0
        for d in range(3, 19):
            pg.evaluate(f"document.querySelector('#dias [data-d=\"{d}\"]').click()"); pg.wait_for_timeout(600)
            pg.evaluate("document.querySelector('#mapa')?.scrollIntoView()"); pg.wait_for_timeout(500)  # v53 (UX-05): MapLibre se baja al llegar al mapa
            r = pg.evaluate("""() => { const el = document.querySelector('#mapa'); if (!el || !el.querySelector('canvas')) return null; const m = el.getBoundingClientRect();
              const ps = [...el.querySelectorAll('.pin:not(.me)')].map(e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, fuera: r.left < m.left - 1 || r.right > m.right + 1 || r.top < m.top - 1 || r.bottom > m.bottom + 1 }; });
              let enc = 0; for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) if (Math.hypot(ps[i].x - ps[j].x, ps[i].y - ps[j].y) < 20) enc++;
              return { n: ps.length, fuera: ps.filter(p => p.fuera).length, enc }; }""")
            if r is None: continue
            total += r['n']
            if r['fuera'] or r['enc']: malos.append((d, r))
        ok(f'{ancho} px: en los 16 días ningún pin queda recortado ni encima de otro ({total} pines medidos)', total > 0 and not malos, malos or 'el mapa no cargó'); c.close()

    print('Cuenta regresiva · por el calendario de quien mira')
    c, pg = abrir(b, reloj='2032-04-30T00:30:00Z')  # 29 de abril, 18:30 en Monterrey: faltan 4 días para el 3 de mayo
    sub = pg.inner_text('#sub')
    ok('29 de abril a las 18:30 en México: «4 days to go» (antes decía 3 desde las 6 de la tarde)', sub.strip().lower().startswith('4 days'), sub); c.close()
    c, pg = abrir(b, reloj='2032-05-02T22:30:00Z')  # 2 de mayo 16:30 en Monterrey, pero en Italia ya es 3 de mayo: manda el día activo
    sub = pg.inner_text('#sub')
    ok('con el viaje ya empezado en Italia no hay cuenta regresiva, aunque en México siga siendo la víspera', 'to go' not in sub.lower() and 'on the trip' in sub.lower(), sub); c.close()

    print('Cerrar sesión · no quedan textos del viaje en el teléfono')
    c, pg = abrir(b)
    pg.evaluate("localStorage['it27d-vistos-osv'] = JSON.stringify(['No hotel in Rome']); localStorage.it27cache = '{}'; localStorage.it27hora = 'x'")
    pg.evaluate("document.querySelector('#yo').click()"); pg.wait_for_timeout(400)
    pg.evaluate("(e => { for (let n = e; n; n = n.parentElement) if (n.tagName === 'DETAILS') n.open = true; e.click(); })(document.querySelector('#salir'))"); pg.wait_for_selector('#dlg[open] button[value=si]', timeout=5000); pg.click('#dlg[open] button[value=si]'); pg.wait_for_timeout(500)  # (R9 B04.6) cerrar sesión ahora pide confirmar y dice qué pasa con lo pendiente
    quedan = pg.evaluate("Object.keys(localStorage).filter(k => k === 'it27cache' || k === 'it27hora' || k.startsWith('it27-vistos-') || k.startsWith('it27d-vistos-'))")
    ok('al salir se borran la copia del viaje, su hora y los avisos vistos', quedan == [], quedan); c.close(); b.close()
print(f'{ok_n} de {ok_n + fallas}'); sys.exit(1 if fallas else 0)
