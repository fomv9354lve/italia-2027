# Road to 9.0 · paquete w_dia_comer en pantalla (demo; Teo = osv, Mia = lau): B3/C3, C4, B4, B1, A7/C5, C6 (idiomas), en es y en, a 360 y 390 px.
# Correr SOLO: BASE=http://localhost:8827 nice -n 15 python3 scripts/prueba_p9_w_dia_comer.py
import os, re, json
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8827')
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:500])
def abrir(b, idioma='es', ancho=390):
    c = b.new_context(viewport={'width': ancho, 'height': 844}, service_workers='block')
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)[:200]))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter|wa\.me|upload\.wikimedia).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(800)
    return c, pg
def it(pg, code): return pg.evaluate("() => { const I = window.__it27; " + code + " }")
def dia(pg, d): pg.click(f'#dias [data-d="{d}"]'); pg.wait_for_timeout(350)
def sin_desborde(pg): return pg.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1")

with sync_playwright() as p:
    b = p.chromium.launch()
    for idioma in ['es', 'en']:
        for ancho in [360, 390]:
            L = f'{idioma} {ancho}px: '
            c, pg = abrir(b, idioma, ancho)
            # ---- B3 / C3: Eat ----
            it(pg, """I.E.slots.push({ id: 'd03-comida', d: 3, momento: 'comida', estado: 'abierto', ancla: false, h: '13:00' });
                      I.E.candidatas.push({ slot_id: 'd03-comida', lugar_id: 'arm' });
                      I.E.plan.push({ id: 'x-cena', d: 3, h: '20:30', quien: 'ambos', txt: 'Cena en Armando', lugar_id: 'arm', dur_min: 90 }); I.pintar();""")
            pg.click('#tabs [data-t="comer"]'); pg.wait_for_timeout(500); dia(pg, 3)
            hs = pg.evaluate("[...document.querySelectorAll('#t-comer .slot h3')].map(h => h.innerText.replace(/\\s+/g, ' ').trim())")
            ya = [h for h in hs if re.search(r'already in the plan|ya en el plan', h)]
            ok(L + 'B3 la cena de las 20:30 aparece UNA vez como ya en el plan, y es la cena', len(ya) == 1 and re.search(r'Dinner|Cena', ya[0]) and not re.search(r'Lunch|Almuerzo|Comida', ya[0]), hs)
            it(pg, "I.E.plan.find(p => p.id === 'x-cena').h = '13:00'; I.E.plan.find(p => p.id === 'x-cena').txt = 'Comida en Armando'; I.pintar();")
            pg.wait_for_timeout(300)
            hs = pg.evaluate("[...document.querySelectorAll('#t-comer .slot h3')].map(h => h.innerText.replace(/\\s+/g, ' ').trim())")
            ya = [h for h in hs if re.search(r'already in the plan|ya en el plan', h)]
            ok(L + 'B3 la comida de las 13:00 resuelve solo el almuerzo', len(ya) == 1 and re.search(r'Lunch|Almuerzo|Comida', ya[0]) and not re.search(r'Dinner|Cena', ya[0]), hs)
            it(pg, "I.E.plan.find(p => p.id === 'x-cena').h = '17:00'; I.E.plan.find(p => p.id === 'x-cena').txt = 'Gelato en Armando'; I.pintar();")
            pg.wait_for_timeout(300)
            hs = pg.evaluate("[...document.querySelectorAll('#t-comer .slot h3')].map(h => h.innerText.replace(/\\s+/g, ' ').trim())")
            ok(L + 'B3 una merienda a las 17:00 no resuelve ni el almuerzo ni la cena', not any(re.search(r'already in the plan|ya en el plan', h) for h in hs), hs)
            # C3: con acuerdos sin aceptar, los botones de voto de la cena no se pueden usar (ya corregido en v50: solo se confirma)
            bloq = pg.evaluate("[...document.querySelectorAll('#t-comer .slot button.voto, #t-comer .slot button[data-acc=\"enviar\"]')].map(x => x.disabled)")
            falta = pg.evaluate("!!document.querySelector('#t-comer .falta-voto')")
            ok(L + 'C3 (confirmación v50) con acuerdos por aceptar, todos los botones de voto y envío están bloqueados', len(bloq) > 0 and falta and all(bloq), (bloq, falta))
            ok(L + 'sin desborde horizontal en Eat', sin_desborde(pg))
            # ---- Day: C4, B4, B1 ----
            pg.click('#tabs [data-t="dia"]'); pg.wait_for_timeout(300)
            it(pg, """I.E.plan.push({ id: 'x-aer', d: 6, h: '11:00', quien: 'osv', txt: 'Llegada al aeropuerto', dur_min: 60 },
                      { id: 'x-bar', d: 6, h: '22:30', quien: 'osv', txt: 'Bar tardio', dur_min: 60, lat: 41.97, lng: 12.60 }); I.pintar();""")
            dia(pg, 6)
            for pid in ['x-aer', 'x-bar']:
                sel = f'.mg-sitio[data-mg-id="{pid}"]'
                pg.locator(sel + ' summary').scroll_into_view_if_needed(); pg.click(sel + ' summary'); pg.wait_for_timeout(200)
            t_aer = pg.inner_text('.mg-sitio[data-mg-id="x-aer"] .mg-cuerpo'); t_bar = pg.inner_text('.mg-sitio[data-mg-id="x-bar"] .mg-cuerpo')
            ok(L + 'C4 bloque sin coordenadas: dice que no puede calcularlo y de qué actividad falta el punto, sin error', re.search(r"(can't work it out|No puedo calcularlo)", t_aer) and 'Llegada al aeropuerto' in t_aer and not pg.errs, t_aer)
            # v51 (N2): antes pedía «no hay nada después que dependa de esto»; ahora «sin choques registrados» e «impacto de traslado desconocido»
            ok(L + 'C4 último bloque del día: «no hay nada después que dependa de esto» y sin botones de minutos', re.search(r'(No recorded clashes|Sin choques registrados)', t_bar) and re.search(r'(Travel impact unknown|Impacto de traslado desconocido)', t_bar) and not re.search(r'\+10 min', t_bar), t_bar)
            # B4: dos actividades a más de 2 km (taxi en la agenda) y el simulador con el mismo modo y origen
            it(pg, """I.E.plan.push({ id: 'x-mi', d: 6, h: '17:40', quien: 'osv', txt: 'Actividad mia', dur_min: 20, lat: 41.9000, lng: 12.4700 },
                      { id: 'x-juntos', d: 6, h: '19:30', quien: 'ambos', txt: 'Encuentro lejos', lat: 41.9400, lng: 12.5200 }); I.pintar();""")
            pg.wait_for_timeout(300)
            sel = '.mg-sitio[data-mg-id="x-mi"]'
            pg.locator(sel + ' summary').scroll_into_view_if_needed(); pg.click(sel + ' summary'); pg.wait_for_timeout(200)
            pg.click(sel + ' [data-mg="opt"][data-v="30"]'); pg.wait_for_timeout(200)
            sim = pg.inner_text(sel + ' .mg-cuerpo')
            tramos = pg.evaluate("[...document.querySelectorAll('#dia .tramo')].map(t => (t.innerText + ' ' + (t.nextElementSibling?.classList.contains('tramo-origen') ? t.nextElementSibling.innerText : '')).replace(/\\s+/g, ' ').trim())")
            ms = re.search(r'(?:Travel|Traslado): ~(\d+) min (by taxi|en taxi|on foot|a pie), (straight line|en línea recta|calculated route|ruta calculada)', sim)
            ok(L + 'B4 la agenda dice modo y origen en cada tramo (línea recta o ruta calculada)', tramos and all(re.search(r'(straight line|en línea recta|calculated route|ruta calculada)', t) for t in tramos), tramos)
            ok(L + 'B4 el simulador usa el mismo modo, la misma cifra y el mismo origen que el tramo de la agenda', ms and any(re.match(rf'~{ms[1]} min {ms[2]}\b.*{re.escape(ms[3])}', t.replace(chr(10), ' ')) for t in tramos) and ms[2] in ('by taxi', 'en taxi'), (ms and ms.group(0), tramos, sim))
            ok(L + 'B1 el veredicto del simulador trae su hora límite y no se contradice con el rango', re.search(r'(Time limit|Hora límite): \d\d:\d\d', sim) or re.search(r"(can't work it out|No puedo calcularlo|can't tell|No puedo decir)", sim), sim)
            m = re.search(r'(?:between|entre las) (\d\d):(\d\d) (?:and|y las) (\d\d):(\d\d)', sim); lim = re.search(r'(?:Time limit|Hora límite): (\d\d):(\d\d)', sim)
            if m and lim:
                lo, hi, L0 = int(m[1]) * 60 + int(m[2]), int(m[3]) * 60 + int(m[4]), int(lim[1]) * 60 + int(lim[2])
                niega = re.search(r"(You would not reach|No alcanzarías|You do not reach|No alcanzas)", sim) is not None
                ok(L + 'B1 si el rango entero cae antes del límite, no dice que no llega', not (hi <= L0 and niega), sim)
            ok(L + 'sin errores de consola ni desborde en Day', not pg.errs and sin_desborde(pg), pg.errs)
            c.close()
    # ---- Cerrado ese día: la app no ofrece elegir ni aceptar un lugar que ella misma marca cerrado ----
    for idioma in ['es', 'en']:
        c, pg = abrir(b, idioma, 390); L = f'{idioma}: '
        it(pg, """I.E.acuerdos.forEach(a => { a.lau = true; a.osv = true; });
                  const cerrado = Object.fromEntries(['dom','lun','mar','mie','jue','vie','sab'].map(k => [k, null]));
                  I.E.lugares.push({ id: 'x-cer', nombre: 'Lugar Cerrado', tipo: 'comida', ciudad: 'Roma', lat: 41.9, lng: 12.47, horario: cerrado });
                  I.E.slots.push({ id: 'x-cena9', d: 9, momento: 'cena', estado: 'abierto', ancla: true, h: '20:30' });
                  I.E.candidatas.push({ slot_id: 'x-cena9', lugar_id: 'x-cer' });
                  for (const rol of ['osv', 'lau']) I.E.votos.push({ slot_id: 'x-cena9', lugar_id: 'x-cer', rol, valor: 'si', ronda: 1 });
                  I.pintar();""")
        pg.click('#tabs [data-t="comer"]'); pg.wait_for_timeout(500); dia(pg, 9)
        slot = pg.evaluate("(() => { const s = [...document.querySelectorAll('#t-comer .slot')].find(x => x.innerText.includes('Lugar Cerrado')); return s ? { t: s.innerText.replace(/\\s+/g, ' '), b: [...s.querySelectorAll('button')].map(x => (x.dataset.acc || x.className) + ':' + (x.dataset.lugar || '')) } : null; })()")
        ok(L + 'cerrado: la ficha dice «Cerrado ese día» y el motivo de por qué no se elige', slot and re.search(r'(Closed that day|Cerrado ese día)', slot['t']) and re.search(r"(can't be chosen|no se puede elegir)", slot['t']), slot)
        ok(L + 'cerrado: ni «Decidir entre los dos» ni «Aceptar» ni botones de voto sobre ese lugar, aunque los dos le dieron ♥', slot and not any(re.search(r'elegir:x-cer|voto.*:x-cer', x) for x in slot['b']), slot and slot['b'])
        ok(L + 'cerrado: si era el único resultado, la ronda dice que no queda ninguna y hay que sugerir otro', slot and re.search(r'(None left, add another place|No queda ninguna, agrega otro lugar)', slot['t']), slot and slot['t'][:300])
        c.close()
    # ---- A7 / C5: To do ----
    for idioma in ['es', 'en']:
        c, pg = abrir(b, idioma, 390); L = f'{idioma}: '
        it(pg, """I.E.plan.push({ id: 'x-mann1', d: 8, h: '09:30', quien: 'ambos', txt: 'Museo Arqueológico Nacional', dur_min: 150 },
                  { id: 'x-mann2', d: 8, h: '10:00', quien: 'ambos', txt: 'Museo Archeologico Nazionale (MANN)', dur_min: 150 }); I.pintar();""")
        pg.click('#tabs [data-t="falta"]'); pg.wait_for_timeout(600)
        for s in pg.query_selector_all('#t-falta details > summary'):
            try: s.click(); pg.wait_for_timeout(60)
            except Exception: pass
        txt = pg.inner_text('#t-falta')
        rep = len(re.findall(r'(Possible repeat|Posible repetido)[^\n]*(Archeologico|Arqueológico)', txt))
        enc = re.findall(r'(?i)(overlap|se enciman)[^\n]*(MANN|Archeologico)', txt)  # integrador: en la cabecera del Día el encime empieza con «Se enciman…»
        ok(L + 'A7 el MANN duplicado sale UNA vez como posible repetido y no como «se enciman»', rep == 1 and not enc, txt[:300])
        btn = pg.locator('#t-falta [data-a="quitar-rep"]')
        ok(L + 'A7 el aviso trae la acción de quitar una', btn.count() == 1)
        if btn.count() == 1:
            btn.first.scroll_into_view_if_needed(); btn.first.click(); pg.wait_for_timeout(300)
            quitada = it(pg, "return I.E.plan.find(p => p.id === 'x-mann2')?.borrado ? true : false")
            ok(L + 'A7 quitar no fusiona en silencio: solo se quita la señalada y con «Deshacer»', quitada and pg.locator('#toast button').count() == 1 and it(pg, "return !I.E.plan.find(p => p.id === 'x-mann1')?.borrado"))
            pg.click('#toast button'); pg.wait_for_timeout(300)
            ok(L + 'A7 «Deshacer» la regresa', it(pg, "return !I.E.plan.find(p => p.id === 'x-mann2')?.borrado"))
        c.close()
    # ---- C6 idiomas: barrido de Day y Eat ----
    ES = re.compile(r"\b(los|las|del|para|con|sin|hoy|aquí|según|falta|reserva|cena|almuerzo|elige|quitar|agregar|puedes|tienes|todavía|nada|también|ahora|siguiente|llegas|llegar|abierto|cerrado)\b|[áéíóúñ¿¡]", re.I)
    EN = re.compile(r"\b(the|and|with|without|your|you|have|has|are|not|this|from|until|add|remove|today|nearby|lunch|dinner|booking|vote|votes|place|here|next|before|after|already|still)\b", re.I)
    DATO = re.compile(r'ejemplo|Guía|parmigiana|guanciale|lunes|Mezzogiorno|prueba|Taverna|tortelli|Rationalist|Chirico|Cacio|Bistr|Armando|Pantheon|Colline|Osteria|Trattoria|Vineria|Hotel|Roscioli|Fori|[«»]', re.I)
    for idioma in ['en', 'es']:
        c, pg = abrir(b, idioma, 390); hits = []
        def texts():
            return pg.evaluate("""() => { const o = []; const w = document.createTreeWalker(document.querySelector('#app'), NodeFilter.SHOW_TEXT);
              while (w.nextNode()) { const n = w.currentNode, p = n.parentElement, t = n.textContent.replace(/\\s+/g, ' ').trim(); if (!t || !p || p.closest('script,style,[hidden]') || !p.getClientRects().length) continue; o.push(t); }
              document.querySelectorAll('[aria-label],[title]').forEach(e => { for (const a of ['aria-label', 'title']) { const v = e.getAttribute(a); if (v) o.push(v); } }); return o; }""")
        rx = ES if idioma == 'en' else EN
        for d in [3, 4, 5, 6, 8]:
            pg.click('#tabs [data-t="dia"]'); pg.wait_for_timeout(150); dia(pg, d)
            for s in pg.query_selector_all('.mg-sitio summary')[:3]:
                try: s.click(); pg.wait_for_timeout(80)
                except Exception: pass
            hits += [t for t in texts() if rx.search(t) and not DATO.search(t)]
        pg.click('#tabs [data-t="comer"]'); pg.wait_for_timeout(400)
        for d in [3, 4, 5]:
            dia(pg, d)
            for s in pg.query_selector_all('#t-comer summary')[:8]:
                try: s.click(); pg.wait_for_timeout(40)
                except Exception: pass
            hits += [t for t in texts() if rx.search(t) and not DATO.search(t)]
        ok(f'{idioma}: C6 Day y Eat sin texto de interfaz en el otro idioma (los nombres propios y datos del usuario no cuentan)', not hits, sorted(set(hits))[:8])
        c.close()
    b.close()
print(f'\n{ok_n} bien, {fallas} fallas')
raise SystemExit(1 if fallas else 0)
