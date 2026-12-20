# Road to 9.0 · k_acuerdos_comer (pantalla, demo): Q05, Q06, Q04, P04.1. Correr: BASE=http://localhost:8813 nice -n 15 python3 scripts/prueba_p9_acuerdos_comer.py
import os, re, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'r9'))
from playwright.sync_api import sync_playwright
from chk import chk, fin
import pw_r9 as P
BASE = os.environ.get('BASE', 'http://localhost:8813')
with sync_playwright() as pw:
    b = pw.chromium.launch()
    c, pg, errs = P.abrir(b, BASE, 'F01+F02')
    P.tab(pg, 'falta'); td = P.texto(pg, '#t-falta')
    chk('Q06', 'To do con 0/5: una sola fila «Aceptar los acuerdos» y ningún botón «Votar»', len(re.findall(r'Aceptar los acuerdos', td)) == 1 and pg.evaluate("[...document.querySelectorAll('#t-falta button')].filter(x => /^Votar$/.test(x.textContent.trim())).length") == 0, td[:200])
    pg.evaluate("document.querySelector('#t-falta [data-a=acuerdos]')?.click()"); pg.wait_for_timeout(500)
    chk('Q06', 'el botón «Aceptar los acuerdos» lleva a Viaje', pg.evaluate("document.querySelector('#t-mas')?.hidden === false || getComputedStyle(document.querySelector('#t-mas')).display !== 'none'"), '')
    P.sub(pg, 'juntos'); j = P.texto(pg, '#t-mas')
    chk('P04.1', 'Together: el botón lleva a los acuerdos y cada uno dice quién aceptó, si está vigente y si bloquea el voto (la versión sale cuando la base la trae)', 'aún no vigente' in j and 'hace falta para votar' in j and 'no bloquea el voto' in j, j[:300])
    P.dia(pg, 3); P.tab(pg, 'comer')
    pg.evaluate("document.querySelectorAll('#t-comer details').forEach(x => x.open = true)")
    B = pg.evaluate("(() => { const o = {}; document.querySelectorAll('#t-comer .comer-bloque').forEach(s => { o[s.querySelector('h3').textContent.trim()] = [...s.querySelectorAll('.op-comida:not(.op-ref) h4')].map(h => h.textContent.trim()); }); return o; })()")
    chk('Q05', 'Eat día 3: Armando solo en la Cena', not any('Armando' in n for n in B.get('Almuerzo', [])) and any('Armando' in n for n in B.get('Cena', [])), B)
    ct = P.texto(pg, '#t-comer')
    chk('Q04', 'Eat dice que la carne 2 de 3 es preferencia y no se cuenta', 'solo una preferencia' in ct, ct[:200])
    chk('Q04', 'Eat: Rifugio no dice «Sirve para los dos»; v52: Comer no menciona la pecera', 'Sirve para los dos' not in ct.split('Rifugio Romano')[-1][:600] and not re.search(r'pecera|mariscos vivos', ct, re.I), re.findall(r'.{0,30}pecera.{0,30}', ct, re.I)[:3])
    chk('Q05', 'sin errores de consola', not errs, errs[:3]); c.close(); b.close()
fin()
