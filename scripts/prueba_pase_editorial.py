# Pase editorial del Día: los 14 puntos que GPT comparó el 9-dic-2026 contra la app publicada (0 de 14 resueltos entonces).
# Una comprobación por punto, numeradas igual. El 12 (precio del Panteón) es un dato del viaje real y aquí no se puede probar.
# Correr SOLO. Local: python3 scripts/prueba_pase_editorial.py · Lo publicado: BASE=https://insieme-italia-2027.pages.dev python3 scripts/prueba_pase_editorial.py
import json, os, re, sys, urllib.request
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8728')
res = []
def punto(n, titulo, c, extra=''):
    res.append((n, bool(c))); print(f"  {'✓' if c else '✗'} {n:>2}. {titulo}" + ('' if c else f' | {str(extra)[:260]}'))
src = urllib.request.urlopen(urllib.request.Request(f'{BASE}/web/muestra.js', headers={'User-Agent': 'prueba-local'})).read().decode('utf-8')
ini, fin = src.index('{'), src.rindex('}') + 1; datos = json.loads(src[ini:fin])
for p in datos['plan']:
    if p['id'] in ('p1', 'p2'): p['lugar'] = 'Fiumicino'  # como en el viaje real: el lugar repite lo que ya dice el título
con_lugar = src[:ini] + json.dumps(datos, ensure_ascii=False) + src[fin:]
for m in datos['miembros']:
    if m['rol'] == 'lau': m['nombre'] = None
sin_nombre = src[:ini] + json.dumps(datos, ensure_ascii=False) + src[fin:]
def abrir(b, muestra, reloj=None, bienvenida=False):
    c = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block', is_mobile=True, has_touch=True)
    c.add_init_script("localStorage['it27-idioma']='en';" + ('' if bienvenida else "localStorage['it27-bienvenida-osv']='1';"))
    pg = c.new_page()
    if reloj: pg.clock.set_fixed_time(reloj)
    pg.route('**/web/muestra.js', lambda r: r.fulfill(status=200, content_type='text/javascript', body=muestra))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo&asistente'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(1500)
    return c, pg
def dia3(pg): pg.evaluate("document.querySelector('#dias [data-d=\"3\"]').click()"); pg.wait_for_timeout(600)
with sync_playwright() as pw:
    b = pw.chromium.launch()
    # ---- A: antes del viaje (hoy real; el viaje de la demo es en 2032)
    c, pg = abrir(b, con_lugar); dia3(pg)
    dia = pg.evaluate("document.querySelector('#dia').innerText"); tdia = pg.evaluate("document.querySelector('#t-dia').innerText")
    vuelo = pg.locator('#dia .paso', has_text='You land at Fiumicino').first.inner_text()
    punto(1, 'el vuelo no repite «Fiumicino» en título y en el renglón de datos', vuelo.count('Fiumicino') == 1, vuelo.replace('\n', ' | '))
    filas = pg.evaluate("""() => [...document.querySelectorAll('#dia .paso')].filter(p => p.querySelector('button.editar')).map(p => { const t = p.querySelector('.hj-nombre').getBoundingClientRect(), e = p.querySelector('button.editar').getBoundingClientRect(); return { misma_linea: e.top < t.bottom && e.bottom > t.top && e.left >= t.right - 1, alto: Math.round(e.height) }; })""")
    punto(2, '«Edit» va en la línea del título, a un toque (ya no es un renglón aparte por actividad)', len(filas) >= 4 and all(f['misma_linea'] and f['alto'] >= 44 for f in filas), filas)
    punto(3, 'la duración estimada dice «~1 h», sin «approx.» ni «estimate»', '~1 h' in dia and 'approx' not in dia.lower() and 'estimate' not in dia.lower(), re.findall(r'.{0,20}(?:approx|estimate).{0,10}', dia)[:3])
    punto(4, 'nada lleva el rótulo «Flexible» (tampoco los vuelos)', 'flexible' not in dia.lower(), dia.lower().count('flexible'))
    punto(5, '«Free time · Until HH:MM» en lugar de «Free stretch»', 'Free time' in dia and re.search(r'Until ~?\d\d:\d\d', dia) and 'Free stretch' not in dia)
    punto(6, 'sin lenguaje de gobierno en el plan («no vote, no approval»)', 'no vote' not in dia.lower() and 'approval' not in dia.lower())
    punto(10, 'una sola acción para agregar al final del plan: «Add activity» (ya no «Add by hand»)', 'Add by hand' not in tdia and tdia.count('Add activity') == 1 and '+ Add a plan' in dia)
    tarjetas = pg.evaluate("""() => [...document.querySelectorAll('.recos-tira .reco')].map(r => ({ nombre: r.querySelector('h3')?.innerText || '', texto: r.innerText, puntaje_visible: [...r.querySelectorAll('.ficha-total, .ficha-barras')].some(e => e.checkVisibility && e.checkVisibility()) }))""")
    plan = pg.evaluate("[...document.querySelectorAll('#dia .paso .hj-nombre')].map(e => e.innerText.toLowerCase()).join(' | ')")
    def repetida(t):
        fr = [x.strip().lower() for x in re.split(r'[.\n]', t) if len(x.strip()) >= 25]; return len(fr) != len(set(fr))
    punto(11, 'recomendaciones: sin puntaje interno a la vista, sin frases repetidas y sin ofrecer lo que ya está en el plan', len(tarjetas) >= 1 and not any(t['puntaje_visible'] or re.search(r'\d(\.\d)?\s*/\s*3\b', t['texto']) or repetida(t['texto']) or t['nombre'].lower()[:10] in plan for t in tarjetas), [(t['nombre'], t['puntaje_visible'], repetida(t['texto'])) for t in tarjetas])
    vivos = pg.evaluate("({ tarde: document.querySelectorAll('[data-re=\"tarde\"]').length, gps: document.querySelectorAll('#gps').length, ahora: document.querySelectorAll('.hj-ahora').length, bloque: document.querySelectorAll('.reencuentro').length })")
    punto(14, 'antes del viaje no hay controles del día en curso (retraso, ubicación, reloj «Now»)', not any(vivos.values()), vivos)
    c.close()
    # ---- B: el día en curso (3 de mayo, 9:00 de Roma)
    c, pg = abrir(b, con_lugar, reloj='2032-05-03T07:00:00Z'); dia3(pg)
    re_txt = pg.locator('#dia .paso.reenc').first.inner_text()
    punto(8, 'el reencuentro dice su hora una sola vez y no repite el lugar que ya es el título', re_txt.replace('not at 11:00', '').count('11:00') == 1 and re_txt.count('Leonardo Express to Termini') == 1 and pg.locator('[data-re="tarde"]').count() == 3, re_txt.replace('\n', ' | '))
    punto(9, 'sin «No data: how to get there»; los retrasos van bajo «Running late?»', 'No data' not in re_txt and 'Running late?' in re_txt and not re.search(r'\+1\s+[05]', re_txt), re_txt.replace('\n', ' | '))
    c.close()
    # ---- C: acompañante sin nombre en la tabla de miembros
    c, pg = abrir(b, sin_nombre, bienvenida=True)
    saludo = pg.locator('.bienv-card p').inner_text() if pg.locator('.bienv-card').count() else ''
    visto = pg.locator('.bienv-card').count(); pg.reload(); pg.wait_for_selector('#app:not([hidden])'); pg.wait_for_timeout(1500); otra_vez = pg.locator('.bienv-card').count()
    punto(13, 'el saludo sale una sola vez (primera visita) y no queda como explicación permanente', visto == 1 and otra_vez == 0, f'primera visita {visto}, segunda {otra_vez}')
    todo = ''
    for t in ('dia', 'falta', 'comer', 'gastos', 'mas'):
        pg.evaluate(f"document.querySelector('#tabs [data-t=\"{t}\"]')?.click()"); pg.wait_for_timeout(400); todo += pg.evaluate("document.querySelector('main').innerText") + '\n'
    punto(7, 'nunca «Traveler B»: sin nombre configurado el trato es neutro y la app ofrece ponerlo', not re.search(r'Traveler [AB]', todo + saludo) and pg.evaluate("(document.querySelector('#yo').click(), !!document.querySelector('#t-cuenta [data-cta=apodo]') && !!document.querySelector('#f-perfil [name=apodo_otro]'))"), re.findall(r'.{0,25}Traveler [AB].{0,15}', todo + saludo)[:3])
    c.close(); b.close()
res.sort(); hechos = sum(1 for _, c in res if c)
print('   · 12. precio del Panteón (5 € en el plan, 7 € en la recomendación): es un dato del viaje real, no del código; aquí no se prueba')
print(f'{hechos} de {len(res)} puntos comprobables resueltos · {BASE}'); sys.exit(0 if hechos == len(res) else 1)
