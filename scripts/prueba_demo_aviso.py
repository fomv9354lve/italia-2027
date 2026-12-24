# La demo pública (?demo) se dice demo, en los dos idiomas y en todas las pestañas, y su muestra trae horas de aterrizaje propias.
# Correr: BASE=http://localhost:8890 nice -n 15 python3 scripts/prueba_demo_aviso.py   (servidor en la raíz de la copia)
import os, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8890'); fallas = []; total = [0]
def ok(nombre, cond, extra=''):
    total[0] += 1
    print(('  ✓ ' if cond else '  ✗ ') + nombre + ('' if cond else f'   {extra}'))
    if not cond: fallas.append(nombre)
with sync_playwright() as p:
    br = p.chromium.launch()
    for idioma, texto in (('en', 'Demo: sample trip'), ('es', 'Demo: viaje de ejemplo')):
        for ancho, alto in ((320, 568), (390, 844)):
            ctx = br.new_context(viewport={'width': ancho, 'height': alto}, service_workers='block')
            ctx.add_init_script(f"localStorage['it27d-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27d-bienvenida-osv']='1';")
            pg = ctx.new_page(); pg.goto(f'{BASE}/web/?demo'); pg.wait_for_selector('#app:not([hidden])', timeout=30000); pg.wait_for_timeout(800)
            vistos = []
            for t in ('dia', 'falta', 'comer', 'gastos', 'mas'):
                pg.click(f'#tabs [data-t="{t}"]'); pg.wait_for_timeout(200)
                vistos.append(pg.is_visible('#demo-aviso') and pg.inner_text('#demo-aviso').strip().lower() == texto.lower())
            ok(f'{idioma} {ancho}: el letrero «{texto}» se ve en las cinco pestañas', all(vistos), vistos)
            ok(f'{idioma} {ancho}: el letrero no ensancha la página', pg.evaluate('document.documentElement.scrollWidth <= innerWidth'))
            horas = pg.evaluate("__it27.E.plan.filter(x => /^p[12]$/.test(x.id)).map(x => x.h)")
            ok(f'{idioma} {ancho}: las llegadas de la muestra son las del ejemplo (07:55 y 10:20)', horas == ['07:55', '10:20'], horas)
            ctx.close()
    br.close()
print(f'\n{total[0] - len(fallas)} bien, {len(fallas)} fallas')
sys.exit(1 if fallas else 0)
