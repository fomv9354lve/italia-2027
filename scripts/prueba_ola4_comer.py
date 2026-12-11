# Ola 4 · b_comer: en la demo, el miércoles el bistró (cierra al mediodía) sale en la cena y no en el almuerzo; la pecera por tipo de evidencia.
# Correr SOLO: BASE=http://localhost:8782 nice -n 15 python3 scripts/prueba_ola4_comer.py
import os, re
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8782')
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:400])
def abrir(b, idioma='es'):
    c = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block')
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    pg.route(re.compile(r'https://(?!localhost).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(1000)
    return c, pg, errs
def tab(pg, t): pg.evaluate(f"document.querySelector('#tabs [data-t=\"{t}\"]')?.click()"); pg.wait_for_timeout(450)
def dia(pg, d): pg.evaluate(f"document.querySelector('#dias [data-d=\"{d}\"]').click()"); pg.wait_for_timeout(350)
# nombres de las tarjetas completas por bloque (Almuerzo / Cena)
BLOQ = """(() => { const o = {}; document.querySelectorAll('#t-comer .comer-bloque').forEach(s => { o[s.querySelector('h3').textContent.trim()] = [...s.querySelectorAll('.op-comida h4')].map(h => h.textContent.trim()); }); return o; })()"""
with sync_playwright() as pw:
    b = pw.chromium.launch()
    c, pg, errs = abrir(b); tab(pg, 'comer'); dia(pg, 5); pg.evaluate("document.querySelectorAll('#t-comer details').forEach(x => x.open = true)")
    B = pg.evaluate(BLOQ); bis = 'Bistró Mezzogiorno (ejemplo)'
    print('H1 · cierre por servicio (miércoles 5)')
    ok('miércoles: el bistró NO sale en el almuerzo', bis not in B['Almuerzo'], B)
    ok('miércoles: el bistró SÍ sale en la cena', bis in B['Cena'], B)
    dia(pg, 6); pg.evaluate("document.querySelectorAll('#t-comer details').forEach(x => x.open = true)"); B = pg.evaluate(BLOQ)
    ok('jueves: el bistró sale en el almuerzo', bis in B['Almuerzo'], B)
    ok('sin errores de consola', not errs, errs[:3]); c.close()
    print('H2 / H3 · pecera por afirmación y etiquetas con objeto')
    c, pg, errs = abrir(b); tab(pg, 'comer'); dia(pg, 6); pg.evaluate("document.querySelectorAll('#t-comer details').forEach(x => x.open = true)")
    T = lambda n: pg.evaluate("(n) => [...document.querySelectorAll('#t-comer .op-comida')].find(a => a.querySelector('h4').textContent === n)?.innerText || ''", n)
    t = T(bis); o = T("Osteria dell'Esempio (ejemplo)")
    ok('solo carta: «Pecera: sin confirmar (la carta no lista mariscos vivos)»', 'Pecera: sin confirmar (la carta no lista mariscos vivos)' in t, t)
    ok('solo carta: «Plato para cada uno: sí · pecera sin confirmar» (ya no «Sirve para los dos»)', 'Plato para cada uno: sí · pecera sin confirmar' in t and 'Sirve para los dos' not in t, t)
    ok('solo carta: no dice «con evidencia» para la pecera', 'Sin pecera: con evidencia' not in t and 'confirmado con evidencia' not in t, t)
    ok('con foto de sala: «Sin pecera: con evidencia del local (foto)» y «Sirve para los dos» sin matiz', 'Sin pecera: con evidencia del local (foto)' in o and 'pecera sin confirmar' not in o, o)
    ok('etiquetas con objeto: «Menú verificado (fecha)» y ningún «Lugar verificado» genérico', re.search(r'Menú verificado \(\d+ de diciembre de 2026\)', t) and 'Lugar verificado' not in pg.inner_text('#t-comer'), t)
    ok('con pecera confirmada va antes que la de carta (a igualdad de lo demás)', pg.evaluate(BLOQ)['Cena'].index("Osteria dell'Esempio (ejemplo)") < pg.evaluate(BLOQ)['Cena'].index(bis), pg.evaluate(BLOQ))
    ok('sin errores de consola', not errs, errs[:3]); c.close()
    # ---- remate 1 (v49): «plato para cada uno» y pecera dichos por separado, en ese orden; en es/en, 360 y 390 px, sin desbordes
    print('R1 · plato para cada uno y pecera, por separado')
    ESC3 = """(() => { const E = window.__it27.E; const ev = (l, c, v) => ({ lugar_id: l, campo: c, valor: v, fragmento: 'x', fuente_url: 'https://e.it/' + l, verificado: '2026-12-09T00:00:00Z' });
      const L = id => ({ id, nombre: id.toUpperCase(), tipo: 'comida', ciudad: 'Roma', lat: 41.9 + Math.random() / 1000, lng: 12.47, fuente: 'https://e.it/' + id, verificado: '2026-12-09' });
      const base = (id, b) => [ev(id, 'plato_lau', { nombre: 'Pasta' }), ev(id, 'plato_osv', { nombre: 'Bistecca' }), ev(id, 'alerta:pecera', { valor: 'no', base: b }), ev(id, 'confianza', { confianza: 'alta', comidas: ['almuerzo', 'cena'] })];
      const ids = ['r1local', 'r1carta', 'r1sinella', 'r1sinel']; E.lugares = [...E.lugares.filter(l => l.ciudad !== 'Roma'), ...ids.map(L)];
      E.evidencias = [...base('r1local', 'foto'), ...base('r1carta', 'carta'), ...base('r1sinella', 'foto').filter(e => e.campo !== 'plato_lau'), ...base('r1sinel', 'carta').filter(e => e.campo !== 'plato_osv')]; window.__it27.pintar(); })()"""
    ETQ = {'es': dict(si='Plato para cada uno: sí', pec_l='Pecera: no hay (prueba del local)', pec_c='Pecera: sin confirmar (solo la carta)', chip_b='Plato para cada uno: sí · pecera sin confirmar', dos='Sirve para los dos', f1='Plato para cada uno: falta el de Mia', f2='Plato para cada uno: falta el de Teo'),
           'en': dict(si='A dish for each of you: yes', pec_l='Seafood tank: none (venue evidence)', pec_c='Seafood tank: not confirmed (menu only)', chip_b='A dish for each of you: yes · seafood tank not confirmed', dos='Works for both of you', f1="A dish for each of you: missing Mia's", f2="A dish for each of you: missing Teo's")}
    for idioma in ('es', 'en'):
        for ancho in (360, 390):
            et = f'[{idioma} {ancho}px]'; T = ETQ[idioma]
            c = b.new_context(viewport={'width': ancho, 'height': 844}, service_workers='block')
            c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
            pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160])); pg.route(re.compile(r'https://(?!localhost).*'), lambda r: r.abort())
            pg.goto(f'{BASE}/web/?demo'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(900)
            dia(pg, 3); tab(pg, 'comer'); pg.evaluate(ESC3); pg.wait_for_timeout(400); pg.evaluate("document.querySelectorAll('#t-comer details').forEach(x => x.open = true)")
            TT = lambda n: pg.evaluate("(n) => [...document.querySelectorAll('#t-comer .op-comida:not(.op-ref)')].find(a => a.querySelector('h4').textContent === n)?.innerText || ''", n)
            lo, ca, se, sl = TT('R1LOCAL'), TT('R1CARTA'), TT('R1SINELLA'), TT('R1SINEL')
            ok(f'R1 {et} pecera confirmada: «{T["si"]}», luego «{T["pec_l"]}», y «{T["dos"]}» a secas', T['si'] in lo and T['pec_l'] in lo and lo.index(T['si']) < lo.index(T['pec_l']) and T['dos'] in lo and T['chip_b'] not in lo, lo[:300])
            ok(f'R1 {et} pecera de carta: «{T["si"]}» primero, luego «{T["pec_c"]}», sin «{T["dos"]}» a secas', T['si'] in ca and T['pec_c'] in ca and ca.index(T['si']) < ca.index(T['pec_c']) and T['chip_b'] in ca and T['dos'] not in ca.replace(T['chip_b'], ''), ca[:300])
            ok(f'R1 {et} falta el plato de ella: lo dice con su nombre, sin chip de «sirve»', T['f1'] in se and T['dos'] not in se and T['si'] not in se, se[:300])
            ok(f'R1 {et} falta el plato de él: lo dice con su nombre', T['f2'] in sl and T['dos'] not in sl, sl[:300])
            nombres = pg.evaluate("[...document.querySelectorAll('#t-comer .comer-bloque')].find(s => s.querySelector('h3').id === 'cb-almuerzo')?.querySelectorAll('.op-comida h4').length")
            ok(f'R1 {et} las cuatro siguen en la lista (el texto no cambia el filtrado)', nombres >= 4, nombres)
            des = pg.evaluate("""(() => { const w = innerWidth, o = []; if (document.documentElement.scrollWidth > w) o.push('pagina ' + document.documentElement.scrollWidth); document.querySelectorAll('#t-comer .op-comida').forEach(a => { const r = a.getBoundingClientRect(); if (r.right > w + 0.5 || a.scrollWidth > a.clientWidth + 1) o.push(a.querySelector('h4').textContent + ' ' + Math.round(r.right) + '/' + a.scrollWidth); a.querySelectorAll('.chip, .verif li').forEach(x => { const q = x.getBoundingClientRect(); if (q.right > r.right + 0.5 || x.scrollWidth > x.clientWidth + 1) o.push('hijo ' + x.textContent.slice(0, 30)); }); }); return o; })()""")
            ok(f'R1 {et} sin desbordes horizontales en las tarjetas ni en sus chips', not des, des)
            ok(f'R1 {et} sin errores de consola', not errs, errs[:3]); c.close()
    b.close()
print(f'\n{ok_n} comprobaciones bien, {fallas} con falla'); raise SystemExit(1 if fallas else 0)
