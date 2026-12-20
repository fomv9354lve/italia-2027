# v53 ronda 5 · defectos de la prueba de uso: Actividad (R5-1), Comer (R5-2 a R5-4), boletos (R5-5), taxis y emergencias (R5-6), foco (R5-7) y barra al 200 % (R5-8).
# Correr SOLO: BASE=http://localhost:8461 nice -n 15 python3 scripts/prueba_v53r5_pantalla.py
import os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
BASE = os.environ.setdefault('BASE', 'http://localhost:8461')
from playwright.sync_api import sync_playwright
import p9_vuelta5a_lib as S
from boletos_bytes import PDF, PNG
from r9.chk import chk, fin
def demo(b, idioma, ancho, yo='osv'):
    c = b.new_context(viewport={'width': ancho, 'height': 844}, service_workers='block')
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); pg.route(re.compile(r'https://(?!localhost).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo' + ('&yo=lau' if yo == 'lau' else '')); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(900); return c, pg
def tab(pg, t): pg.evaluate(f"document.querySelector('#tabs [data-t=\"{t}\"]').click()"); pg.wait_for_timeout(400)
def dia(pg, d): pg.evaluate(f"document.querySelector('#dias [data-d=\"{d}\"]').click()"); pg.wait_for_timeout(400)
ACTIVO = "(() => { const a = document.activeElement; return a ? a.tagName + '|' + (a.dataset.sub || a.innerText || '').slice(0, 40) : ''; })()"
BIT = [
 {'tabla': 'plan', 'fila': 'p1', 'accion': 'UPDATE', 'quien': 'osv', 't': '2026-12-16T15:00:00Z', 'antes': {'txt': 'Paseo por el centro', 'h': '10:00', 'd': 4}, 'despues': {'txt': 'Paseo por el centro', 'h': '11:30', 'd': 4}},
 {'tabla': 'perfil', 'fila': 'x', 'accion': 'UPDATE', 'quien': 'lau', 't': '2026-12-16T14:00:00Z', 'antes': {}, 'despues': {}},
 {'tabla': 'hoteles', 'fila': 'h1', 'accion': 'INSERT', 'quien': 'lau', 't': '2026-12-16T13:00:00Z', 'antes': None, 'despues': {'nombre': 'Hotel de ejemplo'}},
] + [{'tabla': 'tareas', 'fila': f't{i}', 'accion': 'INSERT', 'quien': 'osv', 't': f'2026-12-{15 - i // 24:02d}T{23 - i % 24:02d}:00:00Z', 'antes': None, 'despues': {'txt': f'Tarea {i}'}} for i in range(30)]
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for idioma in ('es', 'en'):
        es = idioma == 'es'
        # R5-1
        S.FX['bitacora'] = BIT; S.ST.update(fail=set(), vacio=set(), sin_red=False)
        c, pg, er = S.nuevo(b, idioma); S.ir(pg); S.ir_a(pg, 'mas', 'actividad'); pg.evaluate("document.querySelectorAll('#t-mas details').forEach(d => d.open = true)"); pg.wait_for_timeout(1500)
        t = pg.inner_text('#bit') if pg.locator('#bit').count() else ''
        chk('R5-1', f'{idioma}: con una hora movida el historial se pinta completo', pg.locator('#bit .r9-h').count() == 25 and ('11:30' in t) and 'Hotel de ejemplo' in t, t[:200])
        pg.evaluate("document.querySelectorAll('#bit details').forEach(d => d.open = true)"); t = pg.inner_text('#bit .r9-h')
        chk('R5-1', f'{idioma}: la hora movida enseña antes y después', '10:00' in t and '11:30' in t, t)
        pg.click('#hist-mas'); pg.wait_for_timeout(300); chk('R5-1', f'{idioma}: «Ver más» enseña el resto', pg.locator('#bit .r9-h').count() == 33 and not er, (pg.locator('#bit .r9-h').count(), er[:1])); c.close()
        # R5-2, R5-4
        c, pg = demo(b, idioma, 390); tab(pg, 'comer'); dia(pg, 3); pg.click('#t-comer [data-acc="proponer"]'); pg.wait_for_timeout(300)
        op = pg.evaluate("[...document.querySelectorAll('#dlg-f option')].map(o => [o.textContent, o.disabled])"); bis = [o for o in op if 'Mezzogiorno' in o[0]]; ya = [o for o in op if re.search('Ya está en la lista|Already on the list', o[0])]
        chk('R5-2', f'{idioma}: el lugar cerrado ese lunes no se puede sugerir', bis and bis[0][1] and re.search('Cerrado ese día|Closed that day', bis[0][0]), op)
        chk('R5-4', f'{idioma}: lo que ya es opción se dice y no se repite', all(o[1] for o in ya) and len(ya) >= 1, op); pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
        slot = pg.evaluate("document.querySelector('#t-comer [data-acc=\"proponer\"]').dataset.slot")
        pg.evaluate("s => { window.__it27.E.candidatas.push({ slot_id: s, lugar_id: 'ej-bistro', propuesta_por: 'lau' }); document.querySelector('#tabs [data-t=comer]').click(); }", slot); pg.wait_for_timeout(400)
        k = pg.evaluate("(() => { const x = [...document.querySelectorAll('#t-comer .cand')].find(n => n.innerText.includes('Mezzogiorno')); return x ? { t: x.innerText, si: x.querySelector('.voto.si')?.disabled ?? null } : null; })()")
        chk('R5-2', f'{idioma}: la tarjeta dice «Cerrado ese día», sin «Horario sin confirmar», y no ofrece el ♥', k and re.search('Cerrado ese día|Closed that day', k['t']) and not re.search('Horario sin confirmar|Hours unknown', k['t']) and k['si'] is not False, k)
        dia(pg, 10); tab(pg, 'comer'); t = pg.inner_text('#t-comer')
        chk('R5-4', f'{idioma}: un día sin comidas tiene botón para planear una', pg.locator('#t-comer [data-acc="planear-comida"]').count() == 1 and not re.search('agrega un lugar|add a place', t), t[:300])
        pg.click('#t-comer [data-acc="planear-comida"]'); pg.wait_for_timeout(400); chk('R5-4', f'{idioma}: el botón abre el formulario de ese día', pg.evaluate("document.querySelector('#dlg').open && document.querySelector('#dlg-f [name=d]')?.value") == '10', pg.evaluate("document.querySelector('#dlg-f [name=d]')?.value")); c.close()
        # R5-3
        c, pg = demo(b, idioma, 390); tab(pg, 'comer'); dia(pg, 3)
        r = pg.evaluate("""() => { const E = window.__it27.E, s = E.slots.find(x => E.candidatas.some(c => c.slot_id === x.id) && x.d === 3), k = E.candidatas.find(c => c.slot_id === s.id).lugar_id;
          for (const rol of ['osv', 'lau']) { const v = E.votos.find(x => x.slot_id === s.id && x.lugar_id === k && x.rol === rol); if (v) v.valor = 'si'; else E.votos.push({ slot_id: s.id, lugar_id: k, rol, valor: 'si', ronda: s.ronda ?? 1 }); }
          s.estado = 'elegido'; s.elegido = k; document.querySelector('#tabs [data-t=comer]').click(); return [...document.querySelectorAll('#t-comer .cand.gana')].map(n => n.innerText).join(' '); }""")
        chk('R5-3', f'{idioma}: ya elegida, se ven las dos marcas, también la propia', 'Teo ♥' in r and 'Mia ♥' in r, r); c.close()
        # R5-5
        c, pg = demo(b, idioma, 390); tab(pg, 'mas'); pg.click('#t-mas [data-sub="docs"]'); pg.wait_for_timeout(900)
        sel = '#t-mas [data-bol-archivo]'; idr = pg.get_attribute(sel, 'data-bol-archivo')
        for nom, mime, datos in (('roto.pdf', 'application/pdf', os.urandom(2048)), ('roto.png', 'image/png', os.urandom(2048)), ('corto.png', 'image/png', PNG[:40])):
            pg.set_input_files(f'#t-mas [data-bol-archivo="{idr}"]', {'name': nom, 'mimeType': mime, 'buffer': datos}); pg.wait_for_timeout(500)
            chk('R5-5', f'{idioma}: {nom} dañado se rechaza con aviso y no queda guardado', pg.locator('#t-mas .bol-error').count() == 1 and pg.locator(f'#t-mas [data-bol-abrir="{idr}"]').count() == 0, pg.inner_text('#t-mas')[:200])
            if not es: chk('R5-5', 'en: el aviso sale en inglés', 'damaged' in pg.inner_text('#t-mas .bol-error'), pg.inner_text('#t-mas .bol-error'))
        pg.set_input_files(f'#t-mas [data-bol-archivo="{idr}"]', {'name': 'bueno.pdf', 'mimeType': 'application/pdf', 'buffer': PDF}); pg.wait_for_timeout(700)
        chk('R5-5', f'{idioma}: el PDF bueno se guarda y ofrece «Reemplazar»', pg.locator(f'#t-mas [data-bol-abrir="{idr}"]').count() == 1 and pg.locator('#t-mas .bol-reemplazar').count() == 1, '')
        pg.set_input_files(f'#t-mas [data-bol-archivo="{idr}"]', {'name': 'roto.pdf', 'mimeType': 'application/pdf', 'buffer': os.urandom(900)}); pg.wait_for_timeout(500)
        chk('R5-5', f'{idioma}: reemplazar por uno dañado conserva el bueno', pg.locator('#t-mas .bol-error').count() == 1 and pg.locator(f'#t-mas [data-bol-abrir="{idr}"]').count() == 1, '')
        pg.set_input_files(f'#t-mas [data-bol-archivo="{idr}"]', {'name': 'otro.png', 'mimeType': 'image/png', 'buffer': PNG}); pg.wait_for_timeout(500); pg.click(f'#t-mas [data-bol-abrir="{idr}"]'); pg.wait_for_timeout(400)
        chk('R5-5', f'{idioma}: reemplazar por uno bueno lo cambia y abre', pg.evaluate("document.querySelector('.bol-visor img')?.naturalWidth > 0"), ''); c.close()
        # R5-6
        c, pg = demo(b, idioma, 390); tab(pg, 'mas'); pg.click('#t-mas [data-sub="moverse"]'); pg.wait_for_timeout(900); pg.evaluate("document.querySelectorAll('#t-mas details').forEach(d => d.open = true)")
        tels = pg.evaluate("[...document.querySelectorAll('#t-mas a[href^=\"tel:\"]')].map(a => a.getAttribute('href'))"); t = pg.inner_text('#t-mas')
        chk('R5-6', f'{idioma}: los taxis se marcan con +39 y su 0, y está el 112', 'tel:112' in tels and 'tel:+39063570' in tels and all(x == 'tel:112' or x.startswith('tel:+39') for x in tels), tels)
        chk('R5-6', f'{idioma}: los precios no mezclan «1.50 EUR» con «€»', not re.search(r'\d EUR\b', t), re.findall(r'.{20}\d EUR', t)[:3]); c.close()
        # R5-7
        c, pg = demo(b, idioma, 390); tab(pg, 'mas'); pg.focus('#t-mas [data-sub="transport"]'); pg.keyboard.press('Enter'); pg.wait_for_timeout(500)
        chk('R5-7', f'{idioma}: al abrir Traslados el foco va al título', pg.evaluate(ACTIVO).startswith('H2|'), pg.evaluate(ACTIVO))
        pg.focus('#t-mas [data-volver]'); pg.keyboard.press('Enter'); pg.wait_for_timeout(700); chk('R5-7', f'{idioma}: al volver, al botón que la abrió', pg.evaluate(ACTIVO) == 'BUTTON|transport', pg.evaluate(ACTIVO))
        pg.focus('#tabs [data-t="comer"]'); pg.keyboard.press('Enter'); pg.wait_for_timeout(400); chk('R5-7', f'{idioma}: al cambiar de pestaña el foco sigue en la pestaña', pg.evaluate(ACTIVO).startswith('BUTTON|'), pg.evaluate(ACTIVO)); c.close()
        # R6-4 y R6-6
        c, pg = demo(b, idioma, 390)
        for vez in (1, 2):
            pg.focus('#yo'); pg.keyboard.press('Enter'); pg.wait_for_timeout(900); chk('R6-4', f'{idioma}: al abrir Cuenta (vez {vez}) el foco va al título', pg.evaluate(ACTIVO).startswith('H2|'), pg.evaluate(ACTIVO)); tab(pg, 'comer')
        frase = 'ciudades con todas sus noches confirmadas' if es else 'cities with every night confirmed'
        tab(pg, 'mas'); t1 = pg.inner_text('#t-mas [data-sub="stays"]'); pg.click('#t-mas [data-sub="stays"]'); pg.wait_for_timeout(500); t2 = pg.inner_text('#stays-resumen')
        n1, n2 = [re.search(r'(\d+ (?:de|of) \d+) ' + frase, x) for x in (t1, t2)]; chk('R6-6', f'{idioma}: Hoteles y el inicio de Viaje dicen lo mismo', bool(n1 and n2) and n1[1] == n2[1], [t1, t2]); c.close()
        # R7: el 112 no depende de que carguen los datos de transporte
        for falta in (True, False):
            c, pg = demo(b, idioma, 320)
            if falta: pg.route(re.compile('transporte_oficial'), lambda r: r.abort()); pg.reload(); pg.wait_for_selector('#app:not([hidden])', timeout=45000)
            tab(pg, 'mas'); pg.click('#t-mas [data-sub="moverse"]'); pg.wait_for_selector('#t-mas p.tenue' if falta else '#t-mas details.mv-ciudad', timeout=15000)
            m = pg.evaluate("(() => { const a = document.querySelectorAll('#t-mas .mv-emergencia a[href=\"tel:112\"]'), p = document.querySelector('#t-mas .mv-emergencia p'); if (a.length !== 1 || !p) return null; const r = a[0].getBoundingClientRect(); return { alto: r.height, pisa: r.right > p.getBoundingClientRect().left, ciudades: document.querySelectorAll('#t-mas details.mv-ciudad').length }; })()")
            chk('R7', f"{idioma}: el 112 se ve y se toca {'sin' if falta else 'con'} los datos de transporte", bool(m) and m['alto'] >= 44 and not m['pisa'] and (m['ciudades'] == 0) == falta, m); c.close()
        # R5-8
        for ancho in (180, 195, 260, 320):
            c, pg = demo(b, idioma, ancho); r = pg.evaluate("(() => { const n = document.querySelector('#tabs'); return { sobra: n.scrollWidth - n.clientWidth, b: [...n.querySelectorAll('button')].map(x => { const q = x.getBoundingClientRect(); return [Math.round(q.left), Math.round(q.right), x.scrollWidth - x.clientWidth]; }), w: innerWidth }; })()")
            chk('R5-8', f'{idioma} {ancho}px: las cinco pestañas se ven enteras', r['sobra'] <= 1 and all(q[0] >= 0 and q[1] <= r['w'] + 1 and q[2] <= 1 for q in r['b']), r); c.close()
    b.close()
fin()
