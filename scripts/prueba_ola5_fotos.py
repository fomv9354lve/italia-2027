# Ola 5 · paquete b_fotos: fotos de las recomendaciones (datos) y nota honesta cuando la foto es de contexto (interfaz, en demo).
# Correr SOLO: BASE=http://localhost:8802 nice -n 15 python3 scripts/prueba_ola5_fotos.py
import json, os, re, subprocess, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8802')
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:400])
def abrir(b, ancho, idioma='en'):
    c = b.new_context(viewport={'width': ancho, 'height': 844}, service_workers='block', device_scale_factor=2)
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter|upload\.wikimedia).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(1000)
    return c, pg, errs
def dia(pg, d): pg.evaluate(f"document.querySelector('#dias [data-d=\"{d}\"]').click()"); pg.wait_for_timeout(350)
def it(pg, js, *a): return pg.evaluate("(a) => { const I = window.__it27; " + js + " }", list(a))
BASE_RECO = {'ciudad': 'Florencia', 'lat': 43.7677, 'lng': 11.2559, 'tipo': 'museo', 'para': 'ambos', 'dur_min': 60, 'reserva': False, 'criterios': {'total': 2.9},
             'por_que': {'en': 'First sentence. Second sentence.', 'es': 'Primera frase. Segunda frase.'}, 'para_lau': {'en': 'x', 'es': 'x'}, 'para_osv': {'en': 'x', 'es': 'x'},
             'foto': 'https://upload.wikimedia.org/x.jpg', 'foto_autor': 'Autor Prueba', 'foto_licencia': 'CC BY-SA 4.0', 'foto_pagina': 'https://commons.wikimedia.org/wiki/File:X.jpg'}
EXACTA = dict(BASE_RECO, id='prueba-exacta', nombre='Lugar con foto exacta')
CONTEXTO = dict(BASE_RECO, id='prueba-contexto', nombre='Lugar con foto de contexto', foto_nota={'en': 'The street, not the workshop', 'es': 'La calle, no el taller'})

print('Datos: las fotos nuevas de datos/recomendaciones.json')
recos = json.load(open(os.path.join(RAIZ, 'datos/recomendaciones.json'), encoding='utf-8'))
sin = [r['id'] for r in recos if not r.get('foto')]
# vuelta5b: forte-prenestino también queda sin foto (su autor era «Enviar a un amigo», texto de interfaz; con CC BY 2.0 sin autor real no se puede atribuir)
ok('solo quedan sin foto las 4 que no tienen foto libre atribuible', sorted(sin) == ['fanfulla-5a', 'forte-prenestino', 'l-asilo-filangieri', 'sparwasser-pigneto'], sin)
con = [r for r in recos if r.get('foto')]
ok('cada una con foto trae autor, licencia libre y página de Commons', all(r['foto_autor'] and re.match(r'^(CC BY(-SA)? \d\.\d|CC0|Public domain)$', r['foto_licencia'] or '') and (r['foto_pagina'] or '').startswith('https://commons.wikimedia.org/wiki/File:') for r in con), [r['id'] for r in con if not r['foto_autor']])
ok('la URL de respaldo es la miniatura https de Wikimedia, sin parámetros de rastreo', all(re.match(r'^https://upload\.wikimedia\.org/wikipedia/commons/', r['foto']) and '?' not in r['foto'] for r in con))
def ancho(p): return int(re.search(r'pixelWidth: (\d+)', subprocess.run(['sips', '-g', 'pixelWidth', p], capture_output=True, text=True).stdout).group(1))
sql = open(os.path.join(RAIZ, 'datos/aplicar/7_fotos.sql'), encoding='utf-8').read()
nuevas = [i for i in re.findall(r"where id = '([^']+)'", sql) if i != 'forte-prenestino']  # vuelta5b: esa va sin foto
locales = [i for i in nuevas if os.path.exists(os.path.join(RAIZ, f'web/fotos/{i}.jpg'))]
ok('las 27 fotos nuevas traen copia local en web/fotos/<id>.jpg', len(nuevas) == 27 and len(locales) == 27, [i for i in nuevas if i not in locales])
ok('ninguna copia local pasa de 960 px de ancho', all(ancho(os.path.join(RAIZ, f'web/fotos/{i}.jpg')) <= 960 for i in locales))
notas = [r for r in con if 'foto_nota' in r]
ok('hay 10 fotos de contexto y cada una trae la nota en inglés y en español, cortas', len(notas) == 10 and all(r['foto_nota'].get('en') and r['foto_nota'].get('es') and len(r['foto_nota']['en']) <= 60 and len(r['foto_nota']['es']) <= 60 for r in notas), len(notas))
ok('las exactas no llevan nota (la nota solo aparece cuando la foto no es del lugar mismo)', all(('foto_nota' in r) == (r['id'] in {n['id'] for n in notas}) for r in con))
ok('el SQL cubre las mismas 28 recomendaciones (27 con foto y forte-prenestino sin ella), es idempotente (fusión de llaves) y termina con comprobación', sql.count('update public.lugares set reco = reco ||') == 27 and 'raise exception' in sql and sql.strip().endswith('commit;'), sql.count('update public'))

with sync_playwright() as pw:
    b = pw.chromium.launch()
    for ancho_px in (390, 360):
        print(f'Interfaz a {ancho_px} px')
        for idioma in ('en', 'es'):
            c, pg, errs = abrir(b, ancho_px, idioma)
            it(pg, "I.E.recomendaciones.push(a[0], a[1]); I.pintar();", EXACTA, CONTEXTO); dia(pg, 8)
            ex = pg.locator('.reco', has_text='Lugar con foto exacta'); cx = pg.locator('.reco', has_text='Lugar con foto de contexto')
            ok(f'[{idioma}] la tarjeta con foto exacta muestra foto y crédito con enlace a Commons', ex.locator('figure.reco-foto img').count() == 1 and ex.locator('figcaption a[href^="https://commons.wikimedia.org/"]').count() >= 1 and 'Autor Prueba' in ex.locator('figcaption').inner_text())
            ok(f'[{idioma}] la tarjeta con foto exacta no muestra nota', ex.locator('.reco-foto-nota').count() == 0)
            esperado = 'The street, not the workshop' if idioma == 'en' else 'La calle, no el taller'
            ok(f'[{idioma}] la tarjeta de contexto muestra la nota junto a la foto', cx.locator('figure.reco-foto .reco-foto-nota').count() == 1 and cx.locator('.reco-foto-nota').inner_text().strip() == esperado, cx.inner_text()[:200] if cx.count() else 'sin tarjeta')
            ok(f'[{idioma}] la de contexto conserva el crédito de la foto', 'Autor Prueba' in cx.locator('figcaption').inner_text())
            desb = pg.evaluate("""() => { const r = document.querySelector('.reco-foto-nota'); if (!r) return 'sin nota'; const f = r.closest('figure').getBoundingClientRect(), n = r.getBoundingClientRect();
                return { nota_dentro: n.left >= f.left - 0.5 && n.right <= f.right + 0.5 && n.top >= f.top - 0.5 && n.bottom <= f.bottom + 0.5, pagina: document.documentElement.scrollWidth <= window.innerWidth, h: n.height }; }""")
            ok(f'[{idioma}] la nota cabe dentro de la foto y la página no se desborda a los lados', isinstance(desb, dict) and desb['nota_dentro'] and desb['pagina'], desb)
            ok(f'[{idioma}] sin errores de JavaScript', not errs, errs)
            c.close()
    b.close()
print(f'\n{ok_n} bien, {fallas} mal')
sys.exit(1 if fallas else 0)
