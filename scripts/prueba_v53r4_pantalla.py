# v53 ronda 4 · defectos de la verificación independiente en pantalla: D1 (pagos aplastados), D2 (texto de cerrar sesión), D5 (hora de la barra sin señal), D7 (textos).
# Correr SOLO: BASE=http://localhost:8461 nice -n 15 python3 scripts/prueba_v53r4_pantalla.py
import os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from playwright.sync_api import sync_playwright
from r9.chk import chk, fin
BASE = os.environ.get('BASE', 'http://localhost:8461')
def ir(b, idioma, ancho, yo='osv'):
    c = b.new_context(viewport={'width': ancho, 'height': 844}, service_workers='block')
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); pg.route(re.compile(r'https://(?!localhost).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo' + ('&yo=lau' if yo == 'lau' else '')); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(900); return c, pg
def tab(pg, t): pg.evaluate(f"document.querySelector('#tabs [data-t=\"{t}\"]')?.click()"); pg.wait_for_timeout(450)
MIDE = "sel => [...document.querySelectorAll(sel)].filter(x => x.offsetParent).map(x => ({ w: Math.round(x.getBoundingClientRect().width), p: Math.round(x.parentElement.getBoundingClientRect().width), t: x.innerText.replace(/\\s+/g, ' ').slice(0, 50) }))"
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for idioma in ('es', 'en'):
        for yo in ('osv', 'lau'):
            c, pg = ir(b, idioma, 390, yo)
            # cobro importado: lleva Editar, Reembolso y «No es mío», el renglón con más botones
            pg.evaluate("window.__it27.E.pagos.push({ id: 'r4x', monto: 40, moneda: 'USD', monto_eur: null, pagado_por: 'osv', reparto: 'mitad', comercio: 'Comercio de nombre largo', fecha: '2032-05-04', fuente: 'banco', bruto: {} }); window.__it27.pintar()")
            for ancho in (320, 344, 360, 375, 380, 390, 400, 412, 430, 768):
                pg.set_viewport_size({'width': ancho, 'height': 844}); tab(pg, 'plata' if pg.locator('#tabs [data-t="plata"]').count() else 'gastos'); pg.evaluate("document.querySelectorAll('main details').forEach(d => d.open = true)"); pg.wait_for_timeout(120)
                ms = pg.evaluate(MIDE, '.pago .x'); mal = [m for m in ms if m['w'] < min(160, m['p'] - 2)]
                chk('D1', f'{idioma} {yo} {ancho}px: el dato de cada pago tiene al menos 160 px ({len(ms)} filas)', len(ms) >= 2 and not mal, mal[:3])
                chk('D1', f'{idioma} {yo} {ancho}px: sin desborde', not pg.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth + 1"), '')
            pg.set_viewport_size({'width': 390, 'height': 844}); pg.click('#yo'); pg.wait_for_timeout(500); t = pg.inner_text('.res-salir-nota')
            chk('D2', f'{idioma} {yo}: Cuenta dice que los boletos y lo no enviado se quedan', ('se quedan aquí' in t and 'boletos guardados' in t) if idioma == 'es' else ('stay here' in t and 'saved tickets' in t), t)
            c.close()
        # Lo que faltaba para 9: «Lo primero» en dos tonos, estado de pago del hotel destacado, boleto a un toque y mapa con tamaño útil
        c, pg = ir(b, idioma, 360); tab(pg, 'falta'); r = pg.evaluate("(() => { const s = document.querySelector('#t-falta .siguiente.grande'), q = s.querySelector('.primero-resto'); return { t: s.innerText, b: s.querySelector('b').innerText, r: q && q.innerText, w: q && getComputedStyle(q).fontWeight }; })()")
        chk('P1', f'{idioma}: «Lo primero» destaca la primera oración y deja el resto, completo, en texto normal', r['r'] and r['w'] == '400' and r['b'].rstrip().endswith('.') and r['r'] in r['t'], r)
        tab(pg, 'mas'); pg.click('#t-mas [data-sub="transport"]'); pg.wait_for_timeout(400); pg.click('#t-mas [data-tras-boleto]'); pg.wait_for_timeout(500)
        chk('P2', f'{idioma}: «Agregar boleto» abre el traslado registrado', pg.evaluate("document.querySelector('#dlg').open && !!document.querySelector('#dlg-f form, #dlg-f input')"), ''); c.close()
        c, pg = ir(b, idioma, 390); tab(pg, 'mas'); pg.click('#t-mas [data-sub="stays"]'); pg.wait_for_timeout(400)
        chk('P3', f'{idioma}: el estado de pago del hotel se lee destacado', pg.locator('#t-mas .pago-est').count() >= 1, '')
        tab(pg, 'dia'); h = pg.evaluate("document.querySelector('#mapa')?.getBoundingClientRect().height || 0"); chk('P4', f'{idioma}: el mapa del Día mide al menos 280 px en teléfono', h >= 280, h); c.close()
        # Tercera vuelta: N6 (origen del traslado), N7 (pines bajo el zoom; sin mapa aquí: se prueba la reserva de espacio), aviso del vuelo en 360x568
        c, pg = ir(b, idioma, 360); pg.set_viewport_size({'width': 360, 'height': 568}); pg.evaluate("document.querySelector('#dias [data-d=\"4\"]').click()"); pg.wait_for_timeout(200); pg.evaluate("document.querySelector('#dias [data-d=\"3\"]').click()"); pg.wait_for_timeout(700)
        t = pg.evaluate("(() => { const a = [...document.querySelectorAll('#cab-dia .avisos .aviso')].find(x => getComputedStyle(x).display !== 'none'), s = a.children[1]; return { t: s.innerText, corta: s.scrollHeight > s.clientHeight + 1, n: a.getAttribute('aria-label') || '' }; })()")
        chk('N9', f'{idioma} 360x568: el aviso plegado del vuelo dice primero los minutos, cabe entero y el texto completo queda en su nombre', re.search(r'^(Solo|Only) 40 min', t['t']) and not t['corta'] and '40 min' in t['n'] and len(t['n']) > len(t['t']), t)
        tab(pg, 'falta'); pg.evaluate("document.querySelectorAll('#t-falta details').forEach(d => d.open = true)"); bt = pg.locator('#t-falta button[data-a="tras"][data-d="13"]')
        chk('N6', f'{idioma}: hay un botón para el traslado del 13', bt.count() >= 1, '')
        if bt.count():
            bt.first.evaluate('e => e.click()'); pg.wait_for_timeout(400); de = pg.evaluate("document.querySelector('#dlg-f [name=de]')?.value"); chk('N6', f'{idioma}: sale de donde se durmió (Siena), no de la excursión', de == 'Siena', de)
        c.close()
        c, pg = ir(b, idioma, 390); c.set_offline(True); pg.evaluate("window.dispatchEvent(new Event('offline'))"); pg.wait_for_timeout(500); t = pg.inner_text('body')
        chk('D5', f'{idioma}: ninguna hora en formato de 12 horas en la barra sin señal', not re.search(r'\d\d:\d\d\s?(a\.?\s?m|p\.?\s?m|AM|PM)', (pg.evaluate("document.querySelector('#offline')?.innerText") or '')), t[:200]); c.close()
fin()
