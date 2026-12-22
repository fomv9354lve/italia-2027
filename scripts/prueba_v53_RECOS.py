# v53 · RECOS (navegador, demo de Teo y Mia, mayo de 2032): horario estructurado en «Agregar al día», puntaje en dos partes e idioma.
# Correr SOLO: BASE=http://localhost:8882 python3 scripts/prueba_v53_RECOS.py   (sale con código 1 si algo falla)
import os, re, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8882')
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:400])
def abrir(b, idioma='es', yo='osv'):
    c = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block')
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo&asistente' + ('&yo=lau' if yo == 'lau' else '')); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(1000)
    return c, pg, errs
def dia(pg, d): pg.evaluate(f"document.querySelector('#dias [data-d=\"{d}\"]').click()"); pg.wait_for_timeout(350)
def it(pg, js, *a): return pg.evaluate("(a) => { const I = window.__it27; " + js + " }", list(a))
BASE_R = {'nombre': 'Museo de prueba', 'ciudad': 'Roma', 'lat': 41.9, 'lng': 12.5, 'tipo': 'museo', 'para': 'ambos', 'dur_min': 60, 'reserva': False, 'cierra': None,
          'criterios': {'fit_lau': 3, 'fit_osv': 3, 'singularidad': 2, 'esfuerzo': 1, 'foto': 3, 'mayo_2027': 2, 'total': 2.5}, 'por_que': {'en': 'A test museum. More.', 'es': 'Un museo de prueba. Más.'},
          'foto': 'https://x.example/a.jpg', 'foto_autor': 'a', 'foto_licencia': 'l', 'foto_pagina': 'https://x.example', 'para_lau': {'en': 'x', 'es': 'x'}, 'para_osv': {'en': 'x', 'es': 'x'}}
CON = {**BASE_R, 'id': 'con-horario', 'nombre': 'Museo con horario', 'horario': {'en': 'Tue-Sun 14:00-19:00', 'es': 'Mar-dom 14:00-19:00'}, 'horario_estado': 'confirmado', 'horario_fuente': 'https://museo.example/horas', 'horario_fecha': '2026-12-12'}
SIN = {**BASE_R, 'id': 'sin-horario', 'nombre': 'Museo sin horario'}

with sync_playwright() as pw:
    b = pw.chromium.launch()
    print('COMER-01 · «Agregar al día» con y sin horario')
    c, pg, errs = abrir(b, 'es')
    it(pg, "I.E.recomendaciones.push(a[0], a[1]); I.pintar();", CON, SIN); dia(pg, 5)
    t = pg.locator('.reco', has_text='Museo con horario').inner_text()
    ok('con horario: la tarjeta dice el horario con su fuente y la fecha de consulta', 'Mar-dom 14:00-19:00' in t and 'consultado el 12 dic 2026' in t, t)
    ok('con horario: el hueco ofrecido no empieza antes de las 14:00', 'Hueco libre' in t and not re.search(r'Hueco libre: de (0\d|1[0-3]):', t), t)
    pg.locator('.reco', has_text='Museo con horario').locator('[data-reco]').click(); pg.wait_for_timeout(500)
    guardado = it(pg, "return I.E.plan.filter(p => p.txt === 'Museo con horario' && p.origen === 'recomendacion').map(p => p.h)")
    ok('con horario: se guarda dentro del horario (14:00 o después) y el aviso no dice «no comprobado»', len(guardado) == 1 and guardado[0] >= '14:00' and 'no está comprobado' not in pg.inner_text('#toast'), (guardado, pg.inner_text('#toast')))
    t2 = pg.locator('.reco', has_text='Museo sin horario').inner_text()
    ok('sin horario: el hueco se marca «su horario no está comprobado»', 'su horario no está comprobado' in t2, t2)
    pg.locator('.reco', has_text='Museo sin horario').locator('[data-reco]').click(); pg.wait_for_timeout(500)
    toast = pg.inner_text('#toast')
    sh = it(pg, "return I.E.plan.filter(p => p.txt === 'Museo sin horario').map(p => p.h || '')"); ok('sin horario: entra al día sin hora inventada y el aviso dice por qué', sh == [''] and 'sin hora: su horario no está comprobado' in toast and 'Museo sin horario' in pg.inner_text('#dia .sin-hora'), (sh, toast))
    ok('sin errores de JavaScript', not errs, errs); c.close()

    print('COMER-03 · puntaje de la ficha')
    c, pg, errs = abrir(b, 'es'); it(pg, "I.E.recomendaciones.push(a[0]); I.pintar();", CON); dia(pg, 5)
    pg.evaluate("document.querySelectorAll('.reco details.ficha').forEach(d => d.open = true)")
    tot = pg.locator('.reco', has_text='Museo con horario').locator('.ficha-total').inner_text()
    ok('dice «Puntaje de la ficha» con gusto y logística, no «afinidad»', 'Puntaje de la ficha 2.5/3' in tot and 'Gusto 2.7/3 (70 %)' in tot and 'Logística 2.0/3 (30 %)' in tot and 'afinidad' not in tot.lower(), tot)
    c.close()

    print('COMER-05 · mismas recomendaciones en los dos idiomas')
    res = {}
    LISTA = "[...document.querySelectorAll('.recos .reco')].map(e => (e.querySelector('[data-reco]')?.dataset.reco || '') + '|' + e.getAttribute('data-nota')).sort()"
    for idioma in ('es', 'en'):
        c, pg, errs = abrir(b, idioma); res[idioma] = {}
        for d in (3, 4, 5, 6): dia(pg, d); res[idioma][d] = pg.evaluate(LISTA)
        c.close()
    ok('los días 3 a 6 ofrecen las mismas recomendaciones en español y en inglés', res['es'] == res['en'], res)
    b.close()
print(f'\n{ok_n} bien, {fallas} mal'); sys.exit(1 if fallas else 0)
