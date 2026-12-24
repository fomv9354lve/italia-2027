# v57-c en pantalla (demo, sin red): tren del plan y tarifa fija de taxi, cena que el plan ya fija, texto de empate y «mapa sin conexión» por idioma.
# Requiere datos/transporte_oficial.json. Correr SOLO: BASE=http://localhost:8473 nice -n 15 python3 scripts/prueba_v57c.py
import os, re
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8473')
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:600])
def abrir(b, idioma):
    c = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block')
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'")
    pg = c.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)[:200]))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter|wa\.me|upload\.wikimedia).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(1200)
    return c, pg
def it(pg, code): return pg.evaluate("() => { const I = window.__it27; " + code + " }")
def dia(pg, d): pg.click(f'#dias [data-d="{d}"]'); pg.wait_for_timeout(400)
def tramos(pg): return pg.evaluate("[...document.querySelectorAll('#dia .tramo > span')].map(x => x.innerText)")
with sync_playwright() as p:
    b = p.chromium.launch()
    for idioma in ['es', 'en']:
        es = idioma == 'es'; L = idioma + ': '
        c, pg = abrir(b, idioma)
        dos = """I.E.plan = I.E.plan.filter(p => p.d !== 3);
          I.E.plan.push({ id: 'a', d: 3, h: '11:00', quien: 'ambos', txt: 'Sales del aeropuerto', lat: 41.8003, lng: 12.2389, dur_min: 30 },
                        { id: 'b', d: 3, h: '15:00', quien: 'ambos', txt: 'Panteón', lat: 41.8986, lng: 12.4769, dur_min: 60 });"""
        it(pg, dos + 'I.pintar();'); dia(pg, 3); tx = tramos(pg)
        ok(L + 'aeropuerto → centro en taxi: tarifa fija de 55, no taxímetro', len(tx) == 1 and re.search('tarifa fija oficial 55' if es else r'official fixed fare €55', tx[0]), tx)
        it(pg, "I.E.plan.push({ id: 'c', d: 3, h: '11:30', quien: 'ambos', txt: 'Leonardo Express a Termini', txt_en: 'Leonardo Express to Termini' }); I.pintar();"); pg.wait_for_timeout(300)
        it(pg, "const a = I.E.plan.find(p => p.id === 'c'); a.lat = 41.8003; a.lng = 12.2389; I.pintar();"); pg.wait_for_timeout(300); tx = tramos(pg)
        ok(L + 'con Leonardo Express en el plan: tren con 32 min y 14, sin taxi', any(re.search(r'Leonardo Express', t) and '32 min' in t and '14' in t for t in tx) and not any('taxi' in t for t in tx), tx)
        it(pg, "I.E.plan = I.E.plan.filter(p => p.id !== 'c'); I.E.plan.find(p => p.id === 'b').nota = 'Vamos en bus'; I.pintar();"); pg.wait_for_timeout(300); tx = tramos(pg)
        ok(L + 'en bus según la nota: se dice el medio y ningún minuto inventado', len(tx) == 1 and re.search('En bus, como dice el plan' if es else 'By bus, as your plan says', tx[0]) and not re.search(r'\d+ min', tx[0]), tx)
        # Cena: Day y Eat coinciden
        it(pg, "I.E.plan.push({ id: 'z', d: 3, h: '20:30', quien: 'ambos', txt: 'Cena de prueba', txt_en: 'Test dinner', dur_min: 90 }); I.pintar();")
        pg.click('#tabs [data-t="comer"]'); pg.wait_for_timeout(500); dia(pg, 3)
        h = pg.evaluate("[...document.querySelectorAll('#t-comer .slot h3')].map(x => x.innerText.replace(/\\s+/g,' '))")
        ok(L + 'una cena del plan que no es candidata: Eat dice «ya en el plan»', any(re.search('ya en el plan' if es else 'already in the plan', x) and '20:30' in x for x in h), h)
        # Empate
        ac = it(pg, "return I.E.acuerdos.find(a => a.id === 'empate').hasOwnProperty('primer_turno')")
        ok(L + 'la demo guarda quién elige primero', ac, ac)
        pg.click('#t-comer [data-acc="acuerdos"]') if pg.query_selector('#t-comer [data-acc="acuerdos"]') else None
        pg.wait_for_timeout(500)
        pt = pg.evaluate("document.querySelector('#pt-bloque')?.textContent || ''")
        ok(L + 'quién elige primero: hay botones y dice qué pasa mientras tanto', re.search('queda sin decidir' if es else 'stays undecided', pt) and pg.evaluate("document.querySelectorAll('#pt-bloque [data-pt]').length") == 2, pt)
        v = pg.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--mapa-sin')")
        ok(L + 'el aviso de mapa sin conexión está en el idioma', ('Mapa sin conexión' if es else 'Map unavailable offline') in v, v)
        ok(L + 'sin errores de página', not pg.errs, pg.errs)
        c.close()
    b.close()
print(f'{ok_n} bien, {fallas} fallas'); raise SystemExit(1 if fallas else 0)
