# El acompañante sin nombre en la tabla miembros: nunca «Traveler B»; trato neutro, liga para ponerle nombre, y el nombre
# que cada quien escribe en su perfil manda en toda la app. Nombres de la prueba: ficticios.
# Correr SOLO: python3 scripts/prueba_nombre_acompanante.py
import json, os, re, sys, urllib.request
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8728')
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:300])
src = urllib.request.urlopen(f'{BASE}/web/muestra.js').read().decode('utf-8')
sin = re.sub(r'("rol":\s*"lau",\s*"nombre":\s*)"[^"]*"', r'\1null', src); assert sin != src, 'no encontré el nombre de lau en la muestra'
VIEJO = re.compile(r'Traveler [AB]|Viajer[oa] [AB]')
def textos(pg):
    out = {}
    for t in ('dia', 'falta', 'comer', 'gastos', 'mas'):
        pg.evaluate(f"document.querySelector('#tabs [data-t=\"{t}\"]')?.click()"); pg.wait_for_timeout(350); out[t] = pg.evaluate("document.querySelector('main').innerText")
    pg.evaluate("document.querySelector('#tabs [data-t=\"dia\"]')?.click()"); pg.wait_for_timeout(300)
    return out
with sync_playwright() as p:
    b = p.chromium.launch(); c = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block'); c.add_init_script("localStorage['it27-idioma']='en'")
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route('**/web/muestra.js', lambda r: r.fulfill(status=200, content_type='text/javascript', body=sin))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo&asistente'); pg.wait_for_selector('#app:not([hidden])'); pg.wait_for_timeout(900)
    saludo = pg.inner_text('.bienv-card p')
    ok('el saludo no inventa un nombre para quien no lo tiene', 'planned with' not in saludo and not VIEJO.search(saludo), saludo)
    pg.click('#cab-dia [data-bienv=ver]'); pg.wait_for_timeout(300)
    pg.evaluate("document.querySelector('#dias [data-d=\"3\"]').click()"); pg.wait_for_timeout(400)
    t = textos(pg); todo = '\n'.join(t.values())
    ok('en ninguna pestaña sale «Traveler B» ni «Viajera B»', not VIEJO.search(todo), VIEJO.findall(todo)[:5])
    ok('el trato de respaldo es «your travel partner»', 'your travel partner' in todo.lower())
    ok('al inicio de frase el respaldo va con mayúscula', not re.search(r'(^|[.!?]\s|\n)your travel partner', todo), re.findall(r'(?:^|[.!?]\s|\n)your travel partner.{0,40}', todo)[:3])
    # Ola 3 (LED-281): el aviso salió del Día (ocupaba la primera pantalla) y vive en la cuenta, que se abre desde el avatar.
    ok('el Día ya no gasta espacio en pedir el nombre', pg.locator('#cab-dia [data-bienv=apodo]').count() == 0)
    pg.click('#yo'); pg.wait_for_timeout(400); liga = pg.locator('#t-cuenta [data-cta=apodo]')
    ok('la cuenta ofrece ponerle nombre al acompañante', liga.count() == 1 and 'travel partner' in liga.inner_text())
    liga.click(); pg.wait_for_timeout(500)
    ok('la liga abre el perfil con el campo listo para escribir', pg.evaluate("document.activeElement?.name") == 'apodo_otro' and pg.evaluate("!document.querySelector('#t-cuenta').hidden"))
    pg.fill('#f-perfil [name=apodo_otro]', 'Nora'); pg.click('#f-perfil button.prim'); pg.wait_for_timeout(700)
    pg.evaluate("document.querySelector('#tabs [data-t=\"dia\"]')?.click()"); pg.wait_for_timeout(400); pg.evaluate("document.querySelector('#dias [data-d=\"3\"]').click()"); pg.wait_for_timeout(400)
    t2 = textos(pg); todo2 = '\n'.join(t2.values())
    ok('con el nombre puesto, el plan del día lo usa', 'nora' in t2['dia'].lower(), t2['dia'][:300])  # el carril va en mayúsculas por estilo
    ok('y el trato de respaldo desaparece de toda la app', 'your travel partner' not in todo2.lower() and not VIEJO.search(todo2), re.findall(r'.{0,30}your travel partner.{0,30}', todo2, re.I)[:3])
    pg.click('#yo'); pg.wait_for_timeout(400)
    ok('ya no se pide el nombre: la cuenta dice con quién viajas', 'Traveling with Nora' in pg.inner_text('#t-cuenta .cta-cab') and 'Add your travel partner' not in pg.inner_text('#t-cuenta .cta-cab'), pg.inner_text('#t-cuenta .cta-cab'))
    ok('sin errores de JavaScript', not errs, errs[:2])
    b.close()
print(f'{ok_n} de {ok_n + fallas}'); sys.exit(1 if fallas else 0)
