# Road to 9.0 · vuelta 7a (N1 a N13): «qué dice la app cuando PARTE del servidor no responde», segunda mano.
# Servidor simulado con rutas del navegador (nada sale a la red). Correr: BASE=http://localhost:8853 nice -n 15 python3 scripts/prueba_p9_vuelta7a.py [A B C D E F G]
import os, re, sys, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from p9_vuelta5a_lib import *
import p9_vuelta5a_lib as L5
from p9_vuelta7a_lib import JS_ESTRECHOS, JS_CONTRASTE
SOLO = set(sys.argv[1:])
fallas = []; hechas = 0
def ok(n, c, extra=''):
    global hechas; hechas += 1
    print(('  ok ' if c else '  FALLA ') + n + ('' if c else f'   {str(extra)[:400]}'), flush=True)
    if not c: fallas.append(n)
def quiere(k): return not SOLO or k in SOLO

def comparar(b, tabla, idi='es', w=390, rol='osv', dia=None, pantallas=PANT):
    # Texto visible de cada pantalla con la tabla sana, caída (500 sin copia) y cargada pero VACÍA.
    sano, _, _, _ = escenario(b, [], idi=idi, w=w, rol=rol, dia=dia, pantallas=pantallas)
    caida, av, errs, _ = escenario(b, [tabla], idi=idi, w=w, rol=rol, dia=dia, pantallas=pantallas)
    vacia, _, _, _ = escenario(b, [], idi=idi, w=w, rol=rol, dia=dia, pantallas=pantallas, vacias=[tabla])
    comunes, solo_c = {}, {}
    for k in sano:
        S, V = set(sano[k]), set(vacia.get(k, []))
        c = [l for l in caida.get(k, []) if l not in S and l in V]
        s = [l for l in caida.get(k, []) if l not in S and l not in V]
        if c: comunes[k] = c
        if s: solo_c[k] = s
    return comunes, solo_c, av, caida, vacia, sano, errs

with sync_playwright() as p:
    b = p.chromium.launch()
    # ================= A: N1, N9 (evidencias, posiciones, sugerencias, entorno) =================
    if quiere('A'):
        for idi in ('es', 'en'):
            L = f'[{idi}]'
            for dia in (None, '7'):
                com, sol, av, caida, vacia, sano, errs = comparar(b, 'evidencias', idi=idi, dia=dia)
                lin = ' | '.join(com.get('comer', []))
                evid = re.compile(r'sin verificar|Plato para cada uno|Sin dato de la pecera|Horario sin confirmar|Aún sin plato|compatible|not checked|A dish for each|No data on the seafood|Hours not confirmed|No vegetarian dish|No meat or seafood', re.I)
                ok(f'{L} N1 evidencias caída (día {dia}): el aviso general nombra la verificación de los lugares', ('verificación de los lugares' in av) if idi == 'es' else ('place checks' in av), av)
                ok(f'{L} N1 evidencias caída (día {dia}): Comer no afirma nada que dependa de evidencias (lo común con la tabla vacía)', not [l for l in com.get('comer', []) if evid.search(l)], com.get('comer'))
                ok(f'{L} N1 evidencias caída (día {dia}): Comer dice que no se pudo cargar la verificación', any(('verificación de los lugares' in l) if idi == 'es' else ('Place checks could not be loaded' in l) for l in caida.get('comer', [])), caida.get('comer', [])[:6])
                ok(f'{L} N1 evidencias caída (día {dia}): en las demás pantallas nada nuevo salvo el aviso', not [k for k in com if k != 'comer'], {k: v for k, v in com.items() if k != 'comer'})
                ok(f'{L} N1 control (día {dia}): con evidencias vacías sí hay afirmaciones, así que la comparación detecta algo', bool([l for l in vacia.get('comer', []) if evid.search(l)]), vacia.get('comer', [])[:5])
                ok(f'{L} N1 sin errores de página', not errs, errs)
            # N9 posiciones, y que sugerencias y entorno no dejan nada afirmado
            com, sol, av, caida, vacia, sano, errs = comparar(b, 'posiciones', idi=idi)
            dist = re.compile(r'sin distancias: aún no hay ubicación|distances are not shown: no hotel location or position yet')
            ok(f'{L} N9 posiciones caída: el aviso general la nombra', ('ubicaciones' in av) if idi == 'es' else ('locations' in av), av)
            ok(f'{L} N9 posiciones caída: Comer no dice «aún no hay ubicación»', not any(dist.search(l) for l in caida.get('comer', [])), [l for l in caida.get('comer', []) if 'ubicaci' in l or 'distan' in l])
            ok(f'{L} N9 posiciones caída: Comer dice que no se pudo cargar tu posición', any(('no se pudo cargar tu posición' in l) if idi == 'es' else ('your position could not be loaded' in l) for l in caida.get('comer', [])), [l for l in caida.get('comer', []) if 'distan' in l])
            ok(f'{L} N9 control: con posiciones vacías Comer sí dice «aún no hay ubicación»', any(dist.search(l) for l in vacia.get('comer', [])), [l for l in vacia.get('comer', []) if 'distan' in l])
            com, sol, av, caida, vacia, sano, errs = comparar(b, 'sugerencias', idi=idi, pantallas=[('falta', None)])
            ok(f'{L} N1 sugerencias caída: To do dice «sugerencias sin cargar» en vez de callar el conteo', any(('sugerencias sin cargar' in l) if idi == 'es' else ('suggestions not loaded' in l) for l in caida.get('falta', [])), caida.get('falta', [])[:8])
            ok(f'{L} N1 sugerencias caída: el aviso general la nombra', ('sugerencias' in av) if idi == 'es' else ('suggestions' in av), av)
        # entorno: lo único que sale es presencia de avisos; con la tabla caída o vacía no hay ninguna frase nueva
        fx = json.loads(json.dumps(L5.FX)); fx['entorno'] = [{'id': 'e1', 'ciudad': 'Roma', 'd': 3, 'para': 'ambos', 'severidad': 'info', 'titulo': 'Huelga de metro', 'titulo_en': 'Metro strike', 'accion': 'Camina', 'accion_en': 'Walk', 'fuente': 'https://example.org/x', 'desde': '2032-05-05T00:00:00Z'}]
        L5.FX = fx; import p9_vuelta5a_lib; p9_vuelta5a_lib.FX = fx
        com, sol, av, caida, vacia, sano, errs = comparar(b, 'entorno', idi='es', pantallas=PANT)
        sin_hora = lambda m: {k: w for k, w in ((k, [l for l in v if 'Copia guardada' not in l]) for k, v in m.items()) if w}; com = sin_hora(com)  # esa línea lleva la hora: cambia si pasa un minuto
        extra = sin_hora(sol)
        extra = {k: v for k, v in extra.items() if v}
        ok('N1 entorno (con un aviso del vigía cargado) caída: la pantalla solo pierde ese aviso, no gana ninguna frase nueva', not com and not extra and not av, (com, extra, av))
        ok('N1 entorno: con la tabla sana sí sale el aviso del vigía (la prueba no es hueca)', any('vigía' in l for l in sano.get('dia', [])), sano.get('dia', [])[:12])
        L5.FX = json.load(open(L5.FX_RUTA)); p9_vuelta5a_lib.FX = L5.FX

    # ================= B: N2 (perfil) =================
    if quiere('B'):
        for idi, w, rol in (('es', 390, 'osv'), ('en', 360, 'lau')):
            L = f'[{idi} {w} {rol}]'
            com, sol, av, caida, vacia, sano, errs = comparar(b, 'perfil', idi=idi, w=w, rol=rol, pantallas=[('cuenta', None)])
            tx = '\n'.join(caida.get('cuenta', []))
            ok(f'{L} N2 perfil caído: Cuenta no dice «N de 5 respondidas»', not re.search(r'\d+ de \d+ respondidas|\d+ of \d+ answered', tx), tx[:300])
            ok(f'{L} N2 perfil caído: Cuenta no dice «lo tiene apagado» ni «prendido»', not re.search(r'lo tiene apagado|lo tiene prendido|has it off|has it on', tx), tx[:300])
            ok(f'{L} N2 perfil caído: Cuenta dice que no se pudo cargar el perfil', ('No se pudo cargar tu perfil' in tx) if idi == 'es' else ("Your profile could not be loaded" in tx), tx[:300])
            ok(f'{L} N2 perfil caído: nada de lo común con el perfil vacío que sea una afirmación sobre el perfil', not [l for l in com.get('cuenta', []) if re.search(r'respondidas|answered|apagado|off|Guardar mi perfil|Save my profile', l)], com.get('cuenta'))
            # controles de la pantalla (sin copia)
            ST['fail'] = {'perfil'}; ST['vacio'] = set(); ST['writes'] = []
            c, pg, errs = nuevo(b, idi, w, rol); ir(pg); pg.click('#yo'); pg.wait_for_timeout(600)
            sw = pg.evaluate("document.querySelectorAll('#t-cuenta input[role=switch]').length")
            gu = pg.evaluate("[...document.querySelectorAll('#t-cuenta button')].filter(x => /Guardar mi perfil|Save my profile/.test(x.innerText)).length")
            fo = pg.evaluate("!!document.querySelector('#f-perfil')")
            ap = pg.evaluate("!!document.querySelector('#t-cuenta [data-cta=apodo]')")
            ok(f'{L} N2 perfil caído: sin interruptores, sin botón de guardar, sin formulario ni «cambiar cómo le dices»', sw == 0 and gu == 0 and not fo and not ap, (sw, gu, fo, ap))
            c.close()
            # control: perfil vacío (cargado) sí ofrece todo
            ST['fail'] = set(); ST['vacio'] = {'perfil'}
            c, pg, errs = nuevo(b, idi, w, rol); ir(pg); pg.click('#yo'); pg.wait_for_timeout(600)
            sw = pg.evaluate("document.querySelectorAll('#t-cuenta input[role=switch]').length")
            ok(f'{L} N2 control: con el perfil cargado pero vacío sí hay interruptores y formulario', sw >= 2 and pg.evaluate("!!document.querySelector('#f-perfil')"), sw)
            c.close(); ST['vacio'] = set()

    # ================= C: N3, N12b (contraste calculado) =================
    if quiere('C'):
        CASOS = [('olivetti', 'dia'), ('olivetti', 'noche'), ('memphis', 'dia'), ('memphis', 'noche'), ('italia', 'dia'), ('italia', 'noche')]
        for piel, vista in CASOS:
            L = f'[{piel} {vista}]'
            # aviso de carga (una tabla caída sin copia)
            ST['fail'] = {'hoteles', 'pagos'}; ST['sin_red'] = False; ST['vacio'] = set()
            c, pg, errs = nuevo(b, 'es', 390)
            pg.goto(BASE + f'/web/?piel={piel}&vista={vista}'); pg.wait_for_selector('#app:not([hidden])', timeout=20000); pg.wait_for_timeout(2500)
            m = pg.evaluate(JS_CONTRASTE, '#r9-carga')
            peor = min([x['r'] for x in m if not x['dis']] or [0])
            ok(f'{L} N3 aviso de carga (texto y «Reintentar»): contraste calculado de {len(m)} textos, el menor es {peor}:1 (mínimo 4,5)', len(m) >= 2 and peor >= 4.5, [x for x in m if x['r'] < 4.5])
            btn = [x for x in m if re.search(r'Reintentar|Retry', x['txt'])]
            ok(f'{L} N3 «Reintentar» del aviso: {btn[0]["r"] if btn else "?"}:1', bool(btn) and btn[0]['r'] >= 4.5, btn)
            c.close()
            # barra «Servidor no disponible»
            ST['fail'] = set(TABLAS) - {'miembros'}; ST['code'] = 500
            c, pg, errs = nuevo(b, 'es', 390)
            ST['fail'] = set()
            pg.goto(BASE + f'/web/?piel={piel}&vista={vista}'); pg.wait_for_selector('#app:not([hidden])', timeout=20000); pg.wait_for_timeout(2500)
            ST['fail'] = set(TABLAS) - {'miembros'}
            pg.goto(BASE + f'/web/?piel={piel}&vista={vista}'); pg.wait_for_timeout(4500)
            m = pg.evaluate(JS_CONTRASTE, '#offline:not([hidden]), #r9-carga')
            peor = min([x['r'] for x in m if not x['dis']] or [0])
            ok(f'{L} N3 barra «Servidor no disponible» y aviso de carga: {len(m)} textos, el menor {peor}:1', len(m) >= 3 and peor >= 4.5, [x for x in m if x['r'] < 4.5])
            c.close()
            # aviso del mapa sin conexión
            ST['fail'] = set()
            c, pg, errs = nuevo(b, 'es', 390)
            pg.goto(BASE + f'/web/?piel={piel}&vista={vista}'); pg.wait_for_selector('#app:not([hidden])', timeout=20000); pg.wait_for_timeout(2000)
            c.set_offline(True); pg.evaluate("window.dispatchEvent(new Event('offline'))"); pg.wait_for_timeout(800)
            pg.evaluate("document.querySelector('#mapa-parcial')?.scrollIntoView()")
            m = pg.evaluate(JS_CONTRASTE, '#mapa-parcial:not([hidden])')
            peor = min([x['r'] for x in m] or [0])
            ok(f'{L} N12b aviso «Sin conexión: el mapa solo muestra…»: {peor}:1', len(m) >= 1 and peor >= 4.5, m)
            c.close()

    if quiere('D'):
        # N4: zoom al 200 % (ancho de 180 a 195 px): sin columnas de texto estrechas y sin desplazamiento horizontal
        from p9_vuelta7a_lib import abrir_demo, recorrer_demo
        for idi, rol in (('es', 'osv'), ('es', 'lau'), ('en', 'osv'), ('en', 'lau')):
            for w in (180, 190, 195):
                c, pg, errs = abrir_demo(b, idi, w, rol)
                res = recorrer_demo(pg)
                estrechos = [(n, len(e)) for n, d, e in res if e]
                desb = [n for n, d, e in res if d]
                ok(f'N4 {idi} {rol} {w} px: {len(res)} pantallas, bloques de texto bajo 60 px: {sum(x[1] for x in estrechos)} {estrechos}', not estrechos and len(res) >= 14, estrechos)
                ok(f'N4 {idi} {rol} {w} px: sin desplazamiento horizontal {desb}', not desb, desb)
                ok(f'N4 {idi} {rol} {w} px: sin errores de página', not errs, errs)
                c.close()
    if quiere('E'):
        # P3: N5, N6, N8, N10, N11, N12a, N13
        def un(fallan, idi='es', w=390, dia=None, rol='osv', pant=None, copia='no'):
            o, av, errs, ab = escenario(b, fallan, copia=copia, idi=idi, w=w, rol=rol, dia=dia, pantallas=pant or PANT)
            return o, av
        # N8: bitácora caída (servidor, no la señal): no dice «sin señal»
        o, av = un(['bitacora'], pant=[('mas', None)])
        t = ' '.join(o.get('mas', []))
        ok('N8 bitácora caída: la portada de Trip no dice «Sin señal» ni «Sin cambios»', not re.search(r'Sin señal|sin señal|Sin cambios|No hay cambios', t), t[:300])
        # N6: lugares caído: Día no ofrece «Agregar un lugar»
        c, pg, errs = nuevo(b, 'es', 390); ST['fail'] = {'lugares'}; ir(pg); ir_a(pg, 'dia')
        ok('N6 lugares caído: Día no ofrece «Agregar un lugar»', pg.locator('#quiero-lugar').count() == 0 and 'Agregar un lugar' not in pg.evaluate('document.querySelector("#t-dia").innerText'))
        c.close()
        ST['fail'] = set()
        c, pg, errs = nuevo(b, 'es', 390, 'osv', '3'); ir(pg); ir_a(pg, 'dia')
        ok('N6 control, lugares sanos: Día sí ofrece «Agregar un lugar»', pg.locator('#quiero-lugar').count() >= 1)
        c.close()
        # N10: tablas caídas que antes sacaban el aviso del aterrizaje. Se busca el texto del aviso («quedan solo 40 minutos»): «Aterriza Mia» también es una fila del plan, y cuántos avisos quedan plegados depende de los datos.
        for tabla in ('presupuesto', 'por_confirmar', 'evidencias', 'posiciones', 'sugerencias'):
            o, av = un([tabla], dia='3', pant=[('dia', None)])
            t = '\n'.join(o.get('dia', []))
            ok(f'N10 {tabla} caída: Día 3 sigue mostrando el aviso de «Aterriza Mia» (y no lo manda a «N avisos más»)', 'Aterriza Mia' in t and 'quedan solo 40 minutos' in t, t[:400])
        # N11: Cuenta, «En este teléfono»: hora legible, no ISO
        c, pg, errs = nuevo(b, 'es', 390); ST['fail'] = set(); ir(pg); ir(pg)
        pg.click('#yo'); pg.wait_for_timeout(600)
        pg.evaluate("document.querySelectorAll('#t-cuenta details').forEach(d => d.open = true)"); pg.wait_for_timeout(300)
        t = pg.evaluate("document.querySelector('#t-cuenta').innerText")
        ok('N11 Cuenta: sin hora en formato ISO crudo', not re.search(r'\d{4}-\d{2}-\d{2}T\d', t), re.findall(r'.{30}\d{4}-\d{2}-\d{2}T.{20}', t))
        c.close()
        # N12a: enlaces «Fuente» de Comer con nombre accesible distinto (la demo trae los datos de muestra con example.org)
        from p9_vuelta7a_lib import abrir_demo, _tab
        for rol in ('lau', 'osv'):
            c, pg, errs = abrir_demo(b, 'es', 390, rol); _tab(pg, 'comer')
            pg.evaluate("document.querySelectorAll('#t-comer details').forEach(d => d.open = true)"); pg.wait_for_timeout(300)
            nombres = pg.evaluate("[...document.querySelectorAll('#t-comer a')].filter(a => a.getBoundingClientRect().height > 0 && a.classList.contains('fuente')).map(a => (a.getAttribute('aria-label') || a.innerText).trim())")
            rep = sorted({n for n in nombres if nombres.count(n) > 1})
            # un nombre que es solo «Fuente: servidor» (con o sin «n de m») no dice de qué es el enlace
            vagos = [n for n in nombres if re.fullmatch(r'(Fuente|Source): [\w.-]+( \(\d+ (de|of) \d+\))?', n)]
            ok(f'N12a Comer ({rol}, demo): {len(nombres)} enlaces de fuente, nombres distintos y cada uno dice de qué es: {nombres[:2]}', len(nombres) >= 3 and not rep and not vagos, vagos or rep)
            c.close()
        # N13: barra «Servidor no disponible» a 180 px: no tapa la cabecera y no es fija
        ST['fail'] = set()
        c, pg, errs = nuevo(b, 'es', 180); ir(pg)
        ST['fail'] = set(TABLAS) - {'miembros'}; pg.goto(BASE + '/web/'); pg.wait_for_timeout(4500)
        m = pg.evaluate("""() => { const o = document.querySelector('#offline'); const r = o.getBoundingClientRect(); const h = document.querySelector('header .marca h1, header h1, header .marca'); const hr = h && h.getBoundingClientRect(); const b = o.querySelector('button').getBoundingClientRect(); return {hidden: o.hidden, pos: getComputedStyle(o).position, alto: Math.round(r.height), tapa: !!hr && hr.height > 0 && r.bottom > hr.top && r.top < hr.bottom && getComputedStyle(o).position === 'fixed', btn: Math.round(b.height), sw: document.documentElement.scrollWidth}; }""")
        ok(f'N13 barra a 180 px: en el flujo (no fija), no tapa la cabecera, «Reintentar» de {m["btn"]} px, sin desplazamiento: {m}', not m['hidden'] and m['pos'] != 'fixed' and not m['tapa'] and m['btn'] >= 36 and m['sw'] <= 180, m)
        c.close()
        ST['fail'] = set()
        # N5: viaje caído: ni asistente ni Moverse inventan fecha o «Hoy»
        o, av = un(['viaje'], pant=[('mas', 'moverse')])
        t = ' '.join(o.get('mas:moverse', []))
        ok('N5 viaje caído: Moverse no marca ninguna ciudad como «Hoy»', not re.search(r'\bHoy\b|\bToday\b', t), t[:300])
    b.close()
print(f'\n{"FALLAN " + str(len(fallas)) if fallas else "ok"} de {hechas}')
sys.exit(1 if fallas else 0)
