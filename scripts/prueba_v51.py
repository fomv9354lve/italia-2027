# v51 · disponibilidad por persona y remates de la auditoría externa, en la demo (Teo y Mia, viaje del 3 al 18 de mayo de 2032), es y en.
#   BASE=http://localhost:8851 nice -n 15 python3 scripts/prueba_v51.py        (SOLO=a1|a3|a4|b1|c1|v2|v3|n para una parte)
#  A1  «Agregar al día» de una recomendación respeta vuelos y salida al aeropuerto: si no cabe, no guarda, dice por qué y ofrece otra fecha
#  A2  lo guardado desde una recomendación conserva su punto del mapa (no pide «Agregar punto en el mapa»)
#  A3  un traslado «(unas 4 h)» ocupa 4 h en el Día; uno sin llegada no deja «tiempo libre» inventado
#  A4  el encuentro tras un aterrizaje justo lo dice en Día y en el simulador «¿Y si me tardo?»
#  B1  Comer no ofrece comidas después de la salida propia y avisa si la otra persona ya salió
#  C1  asistente a 390×844 con historial: «Preguntar» y «Cerrar» completos al abrir
#  V2  «Volver a votar» también en una ronda sin resultado (los dos votos enviados)
#  V3  «traslado sin boleto» solo en Pendientes, no en Día
#  N   remates de la segunda auditoría (N1 a N7)
import os, re
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8851')
SOLO = os.environ.get('SOLO', '')
RELOJ = '2032-04-20T12:00:00'
NOM = {'osv': 'Teo', 'lau': 'Mia'}
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:500])
def abrir(b, idioma, yo, ancho=390, alto=844, reloj=RELOJ, extra='', init=''):
    c = b.new_context(viewport={'width': ancho, 'height': alto}, service_workers='block'); c.clock.set_fixed_time(reloj)
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'; {init}")
    pg = c.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)[:200]))
    pg.route(re.compile(r'https://(?!localhost).*'), lambda r: r.abort())
    pg.goto(f"{BASE}/web/?demo&yo={yo}{extra}"); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(800)
    return c, pg
def ir_dia(pg, d): pg.evaluate(f"document.querySelector('#dias [data-d=\"{d}\"]').click()"); pg.wait_for_timeout(450)
def tab(pg, t): pg.click(f'#tabs [data-t="{t}"]'); pg.wait_for_timeout(350)
def T(idioma, en, es): return es if idioma == 'es' else en

# Último día (18): salida al aeropuerto 10:45 y vuelo 12:45, de los dos; una recomendación de Venecia para los dos de 2 h que abre a las 10:30.
SALIDA = """(sinVuelo) => { const I = __it27, E = I.E;
  E.plan = E.plan.filter(p => !/^v51/.test(p.id));
  if (!sinVuelo) { E.plan.push({ id: 'v51a', d: 18, h: '10:45', quien: 'ambos', txt: 'Al aeropuerto', txt_en: 'To the airport' }); E.plan.push({ id: 'v51v', d: 18, h: '12:45', quien: 'ambos', txt: 'Vuelo de regreso', txt_en: 'Flight home' }); }
  E.recomendaciones = E.recomendaciones || []; if (!E.recomendaciones.find(r => r.id == 'v51-isla')) E.recomendaciones.push({ id: 'v51-isla', nombre: 'Isla de prueba', ciudad: 'Venecia', lat: 45.4977, lng: 12.4176, tipo: 'paseo', para: 'ambos', dur_min: 120, horario: '10:30-18:00', reserva: false, cierra: null, criterios: { fit_lau: 3, fit_osv: 3, singularidad: 3, esfuerzo: 2, foto: 3, total: 2.8 }, dias_cerrado: [] });
  I.pintar(); }"""
def a1(b):
    print('A1/A2 · «Agregar al día» respeta la salida del último día y conserva el punto del mapa')
    for idioma in ('es', 'en'):
        for yo in ('osv', 'lau'):
            P = f'{idioma} {NOM[yo]}'
            c, pg = abrir(b, idioma, yo); pg.evaluate(SALIDA, False); ir_dia(pg, 18)
            btn = '#dia [data-reco="v51-isla"]'
            ok(f'{P} · A1 la recomendación de prueba tiene «Agregar al día» el 18', pg.locator(btn).count() == 1)
            pg.evaluate(f"document.querySelector('{btn}').click()"); pg.wait_for_timeout(600)
            guardada = pg.evaluate("__it27.E.plan.filter(p => p.txt == 'Isla de prueba' && !p.borrado).map(p => [p.d, p.h])")
            toast = pg.inner_text('#toast') if pg.is_visible('#toast') else ''
            ok(f'{P} · A1 no guarda nada el 18 (no cabe antes del aeropuerto)', guardada == [], guardada)
            ok(f'{P} · A1 explica por qué: aeropuerto 10:45, vuelo 12:45, abre 10:30, dura 2 h, nada guardado',
               all(x in toast for x in (['10:45', '12:45', '10:30', '2 h'] + ([ 'no cabe el 18 de mayo', 'No se guardó'] if idioma == 'es' else ["doesn't fit on May 18", 'Nothing was saved']))), toast)
            ok(f'{P} · A1 no dice que encontró un hueco', ('hueco libre donde cabe' not in toast) and ('free gap that fits' not in toast), toast)
            ok(f'{P} · A1 ofrece otra fecha (el 17) con un botón', T(idioma, 'May 17', '17 de mayo') in toast and pg.locator('#toast [data-t="accion"]').count() == 1, toast)
            pg.click('#toast [data-t="accion"]'); pg.wait_for_timeout(500)
            ok(f'{P} · A1 el botón lleva al 17', pg.evaluate("document.querySelector('#dias [aria-current], #dias .on, #dias [aria-selected=\"true\"]')?.dataset.d") == '17', pg.evaluate("[...document.querySelectorAll('#dias [data-d]')].filter(x => x.className.includes('on') || x.getAttribute('aria-current')).map(x => x.dataset.d)"))
            pg.evaluate(f"document.querySelector('{btn}').click()"); pg.wait_for_timeout(700)
            fila = pg.evaluate("__it27.E.plan.find(p => p.txt == 'Isla de prueba' && !p.borrado) || null")
            ok(f'{P} · A1 el 17 sí cabe: a las 10:30 (cuando abre), para los dos', fila and fila['d'] == 17 and fila['h'] == '10:30' and fila['quien'] == 'ambos', fila)
            ok(f'{P} · A2 la actividad guardada conserva el punto (lat/lng de la recomendación)', fila and abs(fila.get('lat', 0) - 45.4977) < 1e-6 and abs(fila.get('lng', 0) - 12.4176) < 1e-6, fila)
            if fila:
                paso = pg.evaluate("(id) => { const b = document.querySelector(`#t-dia button.hj-nombre[data-ficha=\"${id}\"]`); const r = b && b.closest('.cuerpo'); return r ? r.innerText : null; }", fila['id'])
                ok(f'{P} · A2 en Día no pide «Agregar punto en el mapa» para la actividad guardada', paso is not None and T(idioma, 'Add a map point', 'Agregar punto en el mapa') not in paso, paso)
            # sin vuelo ni aeropuerto el 18 cabe a las 10:30 (la regla no bloquea de más)
            pg.evaluate("__it27.E.plan.filter(p => p.txt == 'Isla de prueba').forEach(p => p.borrado = true)"); pg.evaluate(SALIDA, True); ir_dia(pg, 18)
            pg.evaluate(f"document.querySelector('{btn}') && document.querySelector('{btn}').click()"); pg.wait_for_timeout(700)
            fila = pg.evaluate("__it27.E.plan.find(p => p.txt == 'Isla de prueba' && !p.borrado) || null")
            ok(f'{P} · A1 sin salida ese día, el 18 sí cabe a las 10:30', fila and fila['d'] == 18 and fila['h'] == '10:30', fila)
            ok(f'{P} · sin errores de página', not pg.errs, pg.errs)
            c.close()

# Día de cambio (13, Siena → Venecia): traslado de los dos a las 09:00 «(unas 4 h)» y luego cada quien lo suyo.
CAMBIO = """(txt) => { const I = __it27, E = I.E; E.plan = E.plan.filter(p => !/^v51/.test(p.id));
  E.plan.push({ id: 'v51t', d: 13, h: '09:00', quien: 'ambos', txt });
  E.plan.push({ id: 'v51o', d: 13, h: '15:00', quien: 'osv', txt: 'Paseo de Teo', dur_min: 60 });
  E.plan.push({ id: 'v51l', d: 13, h: '16:00', quien: 'lau', txt: 'Museo de Mia', dur_min: 60 });
  E.plan.push({ id: 'v51j', d: 13, h: '19:30', quien: 'ambos', txt: 'Cena juntos', dur_min: 90 }); I.pintar(); }"""
def filas_hilo(pg): return pg.evaluate("[...document.querySelectorAll('#dia .hilo > div')].map(x => [x.className, (x.querySelector('.h') || {}).textContent || '', x.innerText.replace(/\\s+/g, ' ').slice(0, 160)])")
def a3(b):
    print('A3 · el Día usa la duración conocida del traslado y no inventa tiempo libre')
    for idioma in ('es', 'en'):
        c, pg = abrir(b, idioma, 'osv')
        pg.evaluate(CAMBIO, 'Traslado a Venecia (unas 4 h)'); ir_dia(pg, 13)
        fs = filas_hilo(pg); sep = [f for f in fs if 'sep' in f[0] and 'tras-fila' not in f[0]]
        ok(f'{idioma} · A3 con «(unas 4 h)» la separación es a las 13:00, no ~10:00', sep and sep[0][1].strip().lstrip('~') == '13:00' and not any('10:00' in f[1] for f in fs), fs)
        libres = [f for f in fs if 'libre-fila' in f[0]]
        ok(f'{idioma} · A3 ningún tramo libre empieza antes de llegar (13:00)', all(f[1].strip().lstrip('~') >= '13:00' for f in libres), libres)
        pg.evaluate(CAMBIO, 'Traslado a Venecia'); ir_dia(pg, 12); ir_dia(pg, 13)
        fs = filas_hilo(pg); sep = [f for f in fs if 'sep' in f[0] and 'tras-fila' not in f[0]]
        ok(f'{idioma} · A3 sin llegada conocida: la separación no inventa hora y lo dice', sep and sep[0][1].strip() == '' and T(idioma, 'arrival time is not recorded', 'no tiene hora de llegada') in sep[0][2], sep)
        ok(f'{idioma} · A3 sin llegada conocida: la fila del traslado dice que falta la llegada', any(T(idioma, 'arrival time not recorded', 'sin hora de llegada anotada') in f[2] for f in fs), fs)
        ok(f'{idioma} · A3 sin llegada conocida: ningún «tiempo libre» desde ~10:00', not any('libre-fila' in f[0] and f[1].strip().lstrip('~') < '13:00' for f in fs), fs)
        tab(pg, 'falta'); pend = pg.inner_text('#t-falta')
        ok(f'{idioma} · A3 Pendientes no ofrece a Mia tiempo libre desde las 10:00 ese día', not re.search(r'(Free time for Mia|Tiempo libre de Mia)[^\n]*10:00', pend), re.findall(r'.*(?:Free time for Mia|Tiempo libre de Mia).*', pend))
        ok(f'{idioma} · sin errores de página', not pg.errs, pg.errs)
        c.close()

def a4(b):
    print('A4 · el encuentro de las 11:00 tras el aterrizaje de las 10:20 lo dice en Día y en el simulador')
    for idioma in ('es', 'en'):
        for yo in ('osv', 'lau'):
            P = f'{idioma} {NOM[yo]}'
            c, pg = abrir(b, idioma, yo); ir_dia(pg, 3)
            fila = pg.evaluate("(() => { const b = document.querySelector('#t-dia button.hj-nombre[data-ficha=\"p3\"]'); const r = b && b.closest('.cuerpo'); return r ? r.innerText.replace(/\\s+/g, ' ') : ''; })()")
            esperado = (T(idioma, 'You land at 10:20', 'Aterrizas a las 10:20') if yo == 'lau' else T(idioma, 'Mia lands at 10:20', 'Mia aterriza a las 10:20'))
            ok(f'{P} · A4 la fila del encuentro (11:00) avisa del aterrizaje y la llegada probable 11:35–11:50', esperado in fila and '11:35–11:50' in fila and '40 min' in fila, fila)
            # simulador: Teo sobre su aterrizaje (p1), Mia sobre el suyo (p2)
            mio = 'p1' if yo == 'osv' else 'p2'
            pg.evaluate(f"(() => {{ const d = document.querySelector('.mg-sitio[data-mg-id=\"{mio}\"] details.mg'); if (d) {{ d.open = true; d.dispatchEvent(new Event('toggle')); }} }})()"); pg.wait_for_timeout(400)
            sim = pg.evaluate(f"(document.querySelector('.mg-sitio[data-mg-id=\"{mio}\"]') || {{}}).innerText || ''").replace('\n', ' ')
            if yo == 'osv':
                ok(f'{P} · A4 el simulador ya no supone que Mia llega a las 11:00: «entre 11:35 y 11:50» y por qué', T(idioma, 'between 11:35 and 11:50', 'entre las 11:35 y las 11:50') in sim and T(idioma, 'lands at 10:20', 'aterriza a las 10:20') in sim and T(idioma, 'arrives at 11:00, according to the plan', 'llega a las 11:00, según el plan') not in sim, sim)
            else:
                ok(f'{P} · A4 el simulador de Mia cuenta 75 min de migración tras aterrizar', T(idioma, 'passport control and baggage', 'migración y equipaje') in sim and '11:35' in sim, sim)
            ok(f'{P} · sin errores de página', not pg.errs, pg.errs)
            c.close()

COMER18 = """() => { const I = __it27, E = I.E; E.slots = E.slots.filter(s => !/^v51/.test(s.id));
  E.slots.push({ id: 'v51c', d: 18, momento: 'comida', estado: 'abierto', h: '13:45' }); E.slots.push({ id: 'v51d', d: 18, momento: 'cena', estado: 'abierto', ancla: true, h: '20:15' }); I.pintar(); }"""
SOLO_LAU = """() => { const E = __it27.E; E.plan = E.plan.filter(p => !/^v51/.test(p.id));
  E.plan.push({ id: 'v51a', d: 18, h: '10:45', quien: 'lau', txt: 'Mia al aeropuerto', txt_en: 'Mia to the airport' }); E.plan.push({ id: 'v51v', d: 18, h: '12:45', quien: 'lau', txt: 'Vuelo de Mia', txt_en: "Mia's flight" }); __it27.pintar(); }"""
def b1(b):
    print('B1 · Comer aplica la disponibilidad por persona el último día')
    for idioma in ('es', 'en'):
        for yo in ('osv', 'lau'):
            P = f'{idioma} {NOM[yo]}'
            c, pg = abrir(b, idioma, yo); pg.evaluate(SALIDA, False); pg.evaluate(COMER18); ir_dia(pg, 18); tab(pg, 'comer')
            t = pg.inner_text('#t-comer').replace('\n', ' ')
            ok(f'{P} · B1 la comida de las 13:45 dice que queda después de la salida (aeropuerto 10:45, vuelo 12:45)', pg.locator('#t-comer .slot.comida-fuera').count() >= 1 and '10:45' in t and '12:45' in t and T(idioma, 'No lunch here that day', 'queda después de tu salida') in t, t[:600])
            ok(f'{P} · B1 no ofrece lugares para almuerzo ni cena ni votar ese día', pg.locator('#t-comer .comer-bloque .comida-fuera').count() == 2 and pg.locator('#t-comer .slot.comida-fuera [data-acc]').count() == 0, pg.locator('#t-comer .comer-bloque .comida-fuera').count())
            ok(f'{P} · B1 sin «Primer hueco libre» ni sugerencia de hora después del vuelo', T(idioma, 'First free gap', 'Primer hueco libre') not in t, t[:400])
            # solo Mia sale: Teo ve la comida (para él) con el aviso de que Mia ya salió; Mia la ve fuera
            pg.evaluate(SOLO_LAU); ir_dia(pg, 17); ir_dia(pg, 18); tab(pg, 'comer')
            t = pg.inner_text('#t-comer').replace('\n', ' ')
            if yo == 'osv':
                ok(f'{P} · B1 solo sale Mia: a Teo le dice que sería solo para él y no la oculta', T(idioma, "Mia won't be here", 'Mia ya no está') in t and T(idioma, 'It would be just you', 'Sería solo para ti') in t and pg.locator('#t-comer .slot.comida-fuera').count() == 0, t[:600])
            else:
                ok(f'{P} · B1 solo sale Mia: a Mia la comida le queda después de su salida', pg.locator('#t-comer .slot.comida-fuera').count() >= 1, t[:600])
            ok(f'{P} · sin errores de página', not pg.errs, pg.errs)
            c.close()

def c1(b):
    print('C1 · asistente a 390×844 con historial: «Preguntar» y «Cerrar» se ven completos al abrir')
    for idioma in ('es', 'en'):
        for (w, h) in ((390, 844), (320, 568)):
            hist = "JSON.stringify(Array.from({ length: 12 }, (_, i) => ({ q: '¿Qué me falta para el día ' + (i + 3) + '? Una pregunta de prueba con algo de texto', r: 'Respuesta de prueba ' + i + '. Una línea más larga para que el historial crezca de verdad en el teléfono y ocupe varias líneas.' })))"
            c, pg = abrir(b, idioma, 'osv', w, h, extra='&asistente', init=f"localStorage['it27d-as-hist-demo-osv-2032-05-03'] = {hist};")
            pg.evaluate("document.querySelector('#h-as').click()"); pg.wait_for_timeout(900)
            r = pg.evaluate("""(() => { const v = innerHeight, f = s => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom)]; };
              return { v, ir: f('#as-ir'), cerrar: f('#dlg-f .dos button[value=\"no\"]'), t: f('#as-t'), ult: f('#as-h .as-hist > :last-child'), hist: document.querySelectorAll('#as-h .as-hist > *').length }; })()""")
            dentro = lambda x: x and x[0] >= 0 and x[1] <= r['v']
            ok(f'{idioma} {w}×{h} · C1 con historial ({r["hist"]} turnos) «Preguntar» y «Cerrar» completos al abrir y el cuadro de texto visible', dentro(r['ir']) and dentro(r['cerrar']) and dentro(r['t']), r)
            ok(f'{idioma} {w}×{h} · C1 el último turno del historial sigue a la vista (abre en lo último)', r['ult'] and r['ult'][1] > 0 and r['ult'][0] < r['v'], r)
            ok(f'{idioma} {w}×{h} · sin errores de página', not pg.errs, pg.errs)
            c.close()

SEED_V = """([votos, env]) => { const I = __it27, E = I.E;
  E.acuerdos.forEach(a => { a.osv = true; a.lau = true; });
  for (const [id, n] of [['l1', 'Lugar Uno'], ['l2', 'Lugar Dos'], ['l3', 'Lugar Tres']]) if (!E.lugares.find(z => z.id == id)) E.lugares.push({ id, nombre: n, tipo: 'comida', ciudad: 'Roma', lat: 41.9, lng: 12.47 });
  E.slots = E.slots.filter(s => s.id != 'x9'); E.candidatas = E.candidatas.filter(c => c.slot_id != 'x9'); E.votos = E.votos.filter(v => v.slot_id != 'x9'); E.votos_enviados = E.votos_enviados.filter(v => v.slot_id != 'x9');
  E.slots.push({ id: 'x9', d: 9, momento: 'cena', estado: 'abierto', ancla: true, h: '20:30' });
  for (const [l, por] of [['l1', 'osv'], ['l2', 'lau'], ['l3', 'osv']]) E.candidatas.push({ slot_id: 'x9', lugar_id: l, propuesta_por: por });
  for (const [r, l, v] of votos) E.votos.push({ slot_id: 'x9', lugar_id: l, rol: r, valor: v, ronda: 1 });
  for (const r of env) E.votos_enviados.push({ slot_id: 'x9', rol: r, ronda: 1 }); I.pintar(); }"""
def v2(b):
    print('V2 · «Volver a votar» en rondas sin resultado (con los dos votos enviados)')
    casos = {'sin_decision': [('osv', 'l1', 'si'), ('lau', 'l2', 'si')], 'ninguna': [('osv', 'l1', 'veto'), ('lau', 'l2', 'veto'), ('osv', 'l3', 'veto')], 'un_solo_corazon': [('osv', 'l1', 'si')], 'coincidencia': [('osv', 'l1', 'si'), ('lau', 'l1', 'si')]}
    for idioma in ('es', 'en'):
        c, pg = abrir(b, idioma, 'osv')
        for caso, votos in casos.items():
            pg.evaluate(SEED_V, [[list(v) for v in votos], ['osv', 'lau']]); tab(pg, 'comer'); ir_dia(pg, 9)
            hay = pg.locator('#t-comer .slot [data-acc="desbloquear"]').count() == 1
            if caso == 'coincidencia':
                ok(f'{idioma} · V2 {caso}: con resultado NO se ofrece «Volver a votar» (se decide)', not hay)
                continue
            ok(f'{idioma} · V2 {caso}: se ofrece «{T(idioma, "Vote again", "Volver a votar")}»', hay and T(idioma, 'Vote again', 'Volver a votar') in pg.inner_text('#t-comer .slot'), pg.inner_text('#t-comer .slot')[:400])
            if hay:
                pg.click('#t-comer .slot [data-acc="desbloquear"]'); pg.wait_for_timeout(700)
                d = pg.evaluate("(__it27.E.slots.find(s => s.id == 'x9') || {}).desbloqueo || {}")
                ok(f'{idioma} · V2 {caso}: firmar queda registrado (la demo acepta como el servidor) y se puede retirar', d.get('osv') is True and pg.locator('#t-comer .slot [data-acc="retirar_reabrir"]').count() == 1, d)
        # con un solo voto enviado no se ofrece (el servidor lo rechaza)
        pg.evaluate(SEED_V, [[['osv', 'l1', 'si'], ['lau', 'l2', 'si']], ['osv']]); tab(pg, 'comer'); ir_dia(pg, 9)
        ok(f'{idioma} · V2 con un solo voto enviado no se ofrece «Volver a votar»', pg.locator('#t-comer .slot [data-acc="desbloquear"]').count() == 0)
        ok(f'{idioma} · sin errores de página', not pg.errs, pg.errs)
        c.close()

def v3(b):
    print('V3 · «traslado sin boleto» solo en Pendientes')
    for idioma in ('es', 'en'):
        c, pg = abrir(b, idioma, 'osv'); ir_dia(pg, 7)
        dia = pg.inner_text('#t-dia')
        ok(f'{idioma} · V3 el día 7 (Roma → Florencia sin boleto) no dice que falta el boleto en Día', not re.search(T(idioma, r'no ticket yet|ticket missing', r'aún sin boleto|falta el boleto'), dia), re.findall(r'.*(?:boleto|ticket).*', dia)[:5])
        ok(f'{idioma} · V3 la fila del traslado sigue en Día (sale a las 10:00)', pg.locator('#dia .tras-fila').count() == 1 and '10:00' in pg.inner_text('#dia .tras-fila'))
        tab(pg, 'falta'); pend = pg.inner_text('#t-falta')
        ok(f'{idioma} · V3 Pendientes sí lo dice (Roma → Florencia en «Traslados»)', T(idioma, 'Rome → Florence', 'Roma → Florencia') in pend, pend[:300])
        ok(f'{idioma} · sin errores de página', not pg.errs, pg.errs)
        c.close()

def n_aud(b):
    print('N · segunda auditoría en pantalla (N1, N2, N3, N4, N5)')
    for idioma in ('es', 'en'):
        c, pg = abrir(b, idioma, 'osv'); ir_dia(pg, 4)
        tarjetas = pg.eval_on_selector_all('#dia .reco', "xs => xs.map(x => x.innerText.replace(/\\s+/g, ' '))")
        ok(f'{idioma} · N1 cada recomendación trae «Encaje con este día» aparte, con horario habitual y hueco o choque', tarjetas and all(T(idioma, 'How it fits this day', 'Encaje con este día') in t and T(idioma, 'Usual hours', 'Horario habitual') in t for t in tarjetas), tarjetas)
        ok(f'{idioma} · N4 ninguna duración en decimales («1.3 h»)', not any(re.search(r'\b\d+\.\d h\b', t) for t in tarjetas), tarjetas)
        ir_dia(pg, 18); t18 = ' '.join(pg.eval_on_selector_all('#dia .reco', "xs => xs.map(x => x.innerText.replace(/\\s+/g, ' '))"))
        ok(f'{idioma} · N1 Peggy Guggenheim el martes 18: el encaje dice que ese día cierra (no ofrece hueco)', T(idioma, 'Usual hours: closed that day', 'Horario habitual: cerrado ese día') in t18 and T(idioma, 'Free gap', 'Hueco libre') not in t18, t18[:500])
        # N1 posible choque: una recomendación solo para Mia, cuando Teo tiene algo a esa hora
        pg.evaluate("""() => { const E = __it27.E; E.plan = E.plan.filter(p => !/^v51/.test(p.id)); E.plan.push({ id: 'v51x', d: 4, h: '10:00', quien: 'osv', txt: 'Barbería de Teo', dur_min: 60 });
          if (!E.recomendaciones.find(r => r.id == 'v51-mia')) E.recomendaciones.push({ id: 'v51-mia', nombre: 'Taller de prueba', ciudad: 'Roma', lat: 41.9, lng: 12.47, tipo: 'paseo', para: 'lau', dur_min: 60, horario: '10:00-18:00', dias_cerrado: [] }); __it27.pintar(); }""")
        ir_dia(pg, 4); tl = ' '.join(pg.eval_on_selector_all('#dia .reco', "xs => xs.map(x => x.innerText.replace(/\\s+/g, ' '))"))
        ok(f'{idioma} · N1 recomendación de Mia a las 10:00: dice lo que Teo tiene a esa hora y que no es un choque', re.search(T(idioma, r'Meanwhile you have «Barbería de Teo» \(10:00\)\. That is not a clash', r'Mientras tanto tienes «Barbería de Teo» \(10:00\)\. No es un choque'), tl) is not None, tl[-700:])
        # N2: el último bloque de Teo el día 3 (22:30, sin nada después)
        ir_dia(pg, 3)
        pg.evaluate("(() => { const d = document.querySelector('.mg-sitio[data-mg-id=p5] details.mg'); if (d) { d.open = true; d.dispatchEvent(new Event('toggle')); } })()"); pg.wait_for_timeout(400)
        sim = pg.evaluate("(document.querySelector('.mg-sitio[data-mg-id=p5]') || {}).innerText || ''").replace('\n', ' ')
        ok(f'{idioma} · N2 sin nada después: «sin choques registrados» e «impacto de traslado desconocido»', T(idioma, 'No recorded clashes', 'Sin choques registrados') in sim and T(idioma, 'Travel impact unknown', 'Impacto de traslado desconocido') in sim, sim[:400])
        ok(f'{idioma} · sin errores de página', not pg.errs, pg.errs)
        c.close()

PARTES = {'a1': a1, 'a3': a3, 'a4': a4, 'b1': b1, 'c1': c1, 'v2': v2, 'v3': v3, 'n': n_aud}
with sync_playwright() as p:
    b = p.chromium.launch()
    for k, f in PARTES.items():
        if not SOLO or SOLO == k: f(b)
    b.close()
print(f'\n{ok_n} bien, {fallas} mal')
raise SystemExit(1 if fallas else 0)
