# Ola 4 · mover de día, en la demo: dos personas, dos idiomas, 360 y 390 de ancho.
# Correr SOLO: BASE=http://localhost:8791 nice -n 15 python3 scripts/prueba_ola4_mover.py   (FOTOS=evidencia_mover guarda capturas)
import os, re, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8791'); FOTOS = os.environ.get('FOTOS')
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:400])
def abrir(b, ancho, idioma, yo):
    c = b.new_context(viewport={'width': ancho, 'height': 844}, service_workers='block')
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo' + ('&yo=lau' if yo == 'lau' else '')); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(900)
    return c, pg, errs
def tab(pg, t): pg.evaluate(f"document.querySelector('#tabs [data-t=\"{t}\"]')?.click()"); pg.wait_for_timeout(400)
def cambio(pg, tabla, fila): pg.evaluate("([t, f]) => window.__it27.cambio({ table: t, eventType: 'INSERT', new: f })", [tabla, fila])
def foto(pg, nombre):
    if FOTOS: os.makedirs(FOTOS, exist_ok=True); pg.screenshot(path=os.path.join(FOTOS, nombre + '.png'), full_page=False)
def dlg_abierto(pg): return pg.evaluate("document.querySelector('#dlg').open")
def cerrar(pg): pg.evaluate("document.querySelector('#dlg').close('no')"); pg.wait_for_timeout(250)
def plan(pg, i): return pg.evaluate("id => { const p = window.__it27.E.plan.find(x => x.id === id); return p ? { d: p.d, h: p.h, borrado: p.borrado || null } : null }", i)
def grupos(pg): return pg.evaluate("[...document.querySelectorAll('#dlg-f select[name=d] optgroup')].map(g => ({ et: g.label, ops: [...g.querySelectorAll('option')].map(o => ({ v: +o.value, t: o.textContent })) }))")
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for ancho, idioma, yo in [(390, 'es', 'osv'), (360, 'en', 'osv'), (390, 'en', 'lau'), (360, 'es', 'lau')]:
        es = idioma == 'es'; print(f'--- {ancho}px · {idioma} · {yo}'); sfx = f'{ancho}_{idioma}_{yo}'
        c, pg, errs = abrir(b, ancho, idioma, yo)
        # estado provocado (la demo es mayo de 2032: 3 a 6 Roma, 7 a 10 Florencia; el 3 y el 10 son lunes)
        cambio(pg, 'lugares', {'id': 'mv-l', 'nombre': 'Galería Borghese', 'tipo': 'museo', 'ciudad': 'Roma', 'cierra': 'Mondays'})
        cambio(pg, 'plan', {'id': 'mv-a', 'd': 4, 'h': '10:00', 'dur_min': 60, 'quien': 'ambos', 'txt': 'Galería Borghese', 'lugar_id': 'mv-l', 'reservado': 'ABC123'})
        cambio(pg, 'plan', {'id': 'mv-b', 'd': 5, 'h': '10:00', 'dur_min': 120, 'quien': 'ambos', 'txt': 'Foro Romano'})
        cambio(pg, 'plan', {'id': 'mv-c', 'd': 6, 'h': '14:00', 'dur_min': 60, 'quien': 'ambos', 'txt': 'Plaza Navona'})
        cambio(pg, 'plan', {'id': 'mv-m1', 'd': 5, 'h': '15:00', 'dur_min': 90, 'quien': 'ambos', 'txt': 'Museo Nacional', 'lat': 41.9, 'lng': 12.5})
        cambio(pg, 'plan', {'id': 'mv-m2', 'd': 5, 'h': '15:30', 'dur_min': 90, 'quien': 'ambos', 'txt': 'Museo Nacional (MANN)', 'lat': 41.90027, 'lng': 12.5})
        cambio(pg, 'plan', {'id': 'mv-v', 'd': 16, 'h': '11:00', 'dur_min': 90, 'quien': 'ambos', 'txt': 'Termas de Caracalla'})
        cambio(pg, 'tareas', {'id': 'mv-t', 'txt': 'Comprar boletos Termas de Caracalla, lun 17', 'dueno': 'ambos'})
        # 1 · el selector: grupos, razones, mismo select y mismos valores
        pg.evaluate("document.querySelector('#dias [data-d=\"5\"]').click()"); pg.wait_for_timeout(400)
        pg.evaluate("document.querySelector('#dias [data-d=\"4\"]').click()"); pg.wait_for_timeout(400)
        pg.evaluate("[...document.querySelectorAll('[data-plan]')].find(b => b.dataset.plan === 'mv-m1' || b.dataset.plan === 'mv-a').click()"); pg.wait_for_timeout(400)
        ok('1 · el formulario de editar abre con el mismo <select name="d">', dlg_abierto(pg) and pg.locator('#dlg-f select[name=d]').count() == 1)
        g = grupos(pg); et = [x['et'] for x in g]
        ok('1 · los grupos salen en orden: encajan, con aviso, no encajan', et == ([ 'Días que encajan', 'Con aviso', 'No encajan'] if es else ['Days that fit', 'With a warning', 'Do not fit']), et)
        todos = [o for x in g for o in x['ops']]
        ok('1 · siguen los 16 días con los mismos valores', sorted(o['v'] for o in todos) == list(range(3, 19)), [o['v'] for o in todos])
        ok('1 · lo que se guarda no cambia: el valor seleccionado es el día actual', pg.input_value('#dlg-f select[name=d]') == '4')
        porv = {o['v']: o['t'] for o in todos}
        ok('1 · el día actual dice «día actual»', bool(re.search(r'(current day|día actual)', porv[4])), porv[4])
        ok('1 · un día de otra ciudad dice dónde están (no encaja)', bool(re.search(r'(they are in Florence|están en Florencia)', porv[9])) and porv[9] and any(o['v'] == 9 for o in g[2]['ops']), porv[9])
        ok('1 · con reserva hecha, otro día de la misma ciudad es «con aviso» y lo dice', bool(re.search(r'(already booked|ya tiene reserva)', porv[5])) and any(o['v'] == 5 for o in g[1]['ops']), porv[5])
        ok('1 · el lunes cerrado (dato) no encaja y dice «cierra los lunes»', bool(re.search(r'(closed on Mondays|cierra los lunes)', porv[3])) and any(o['v'] == 3 for o in g[2]['ops']), porv[3])
        ok('1 · el día de cambio de ciudad sale con aviso', any(o['v'] == 7 for o in g[1]['ops']) and bool(re.search(r'(travel day|cambio de ciudad|traslado)', porv[7])), porv[7])
        pg.select_option('#dlg-f select[name=d]', '5'); pg.wait_for_timeout(200)
        ay = pg.inner_text('#fp-dia-ayuda')
        ok('1 · al elegir un día con aviso, la línea de ayuda dice las razones', bool(re.search(r'(already booked|ya tiene reserva)', ay, re.I)) and bool(re.search(r'(overlaps Foro Romano, 10:00|se cruza con Foro Romano, 10:00)', ay, re.I)), ay)
        bh = pg.locator('#fp-hora-libre'); lib = bh.inner_text() if bh.is_visible() else ''
        ok('1 · si hay hora libre sugerida, sale el botón «Usar las HH:MM»', bool(re.fullmatch(r'(Use|Usar las) \d\d:\d\d', lib)), lib)
        antes_h = pg.input_value('#dlg-f [name=h]')
        ok('1 · elegir el día NO cambia la hora ni el plan', antes_h == '10:00' and plan(pg, 'mv-a')['d'] == 4, [antes_h, plan(pg, 'mv-a')])
        pg.evaluate("document.querySelector('#dlg-f select[name=d]').scrollIntoView({block:'center'})"); foto(pg, f'selector_{sfx}')
        ok('1 · el selector, la ayuda y el botón caben en el ancho y la página no se desborda', pg.evaluate("document.documentElement.scrollWidth <= innerWidth && ['#dlg-f select[name=d]', '#fp-dia-ayuda', '#fp-hora-libre'].every(q => { const e = document.querySelector(q), f = document.querySelector('#dlg-f').getBoundingClientRect(); return e.hidden || e.getBoundingClientRect().right <= f.right + 0.5; })"))
        hl = lib.split()[-1]; bh.click()
        ok('1 · el botón pone la hora libre en el campo (no se cambia sola antes)', pg.input_value('#dlg-f [name=h]') == hl and hl != '10:00', [hl, pg.input_value('#dlg-f [name=h]')])
        cerrar(pg)
        ok('1 · cancelar no escribe nada', plan(pg, 'mv-a') == {'d': 4, 'h': '10:00', 'borrado': None}, plan(pg, 'mv-a'))
        # 2 · mover guarda, deshace
        pg.evaluate("[...document.querySelectorAll('[data-plan]')].find(b => b.dataset.plan === 'mv-a').click()"); pg.wait_for_timeout(400)
        pg.select_option('#dlg-f select[name=d]', '6'); pg.wait_for_timeout(150)
        ok('2 · hasta guardar nada se escribe', plan(pg, 'mv-a')['d'] == 4)
        pg.click('#dlg-f .prim'); pg.wait_for_timeout(700)
        ok('2 · mover guarda el cambio normal de la actividad', plan(pg, 'mv-a')['d'] == 6 and plan(pg, 'mv-a')['h'] == '10:00', plan(pg, 'mv-a'))
        t = pg.inner_text('#toast') if pg.locator('#toast').count() else ''
        ok('2 · el aviso dice a qué día pasó y ofrece deshacer', bool(re.search(r'(Moved to|Pasó al)', t)) and bool(re.search(r'(Undo|Deshacer)', t)), t)
        ok('2 · con reserva hecha, el aviso dice que la reserva sigue siendo del día anterior', bool(re.search(r'(The booking is still for May 4|La reserva sigue siendo del 4 de mayo)', t)), t)
        foto(pg, f'guardado_{sfx}')
        pg.evaluate("[...document.querySelectorAll('#toast button')].find(b => /(Undo|Deshacer)/.test(b.innerText)).click()"); pg.wait_for_timeout(700)
        ok('2 · deshacer lo regresa al día de origen', plan(pg, 'mv-a')['d'] == 4, plan(pg, 'mv-a'))
        # 3 · acceso desde «mismo lugar»
        tab(pg, 'falta'); pg.evaluate("document.querySelectorAll('#t-falta details').forEach(d => d.open = true)"); pg.wait_for_timeout(300)
        mv = pg.locator('#t-falta button[data-a=mover]')
        ok('3 · el aviso de mismo lugar trae «Mover a otro día» junto a «Editar o quitar»', mv.count() == 1 and bool(re.search(r'(Move to another day|Mover a otro día)', mv.inner_text())) and pg.evaluate("[...document.querySelectorAll('#t-falta .hall.fila')].some(e => /(Edit or remove|Editar o quitar)/.test(e.innerText))"), mv.count())
        pg.evaluate("document.querySelector('#t-falta .hall-mover').scrollIntoView({block:'center'})"); foto(pg, f'falta_mismo_{sfx}')
        mv.click(); pg.wait_for_timeout(500)
        ok('3 · abre la edición de la SEGUNDA entrada con el foco en el selector de día', dlg_abierto(pg) and 'MANN' in pg.input_value('#dlg-f [name=txt]') and pg.evaluate("document.activeElement && document.activeElement.name") == 'd', pg.evaluate("document.activeElement && document.activeElement.name"))
        ok('3 · nada se movió ni se borró al abrir', plan(pg, 'mv-m2') == {'d': 5, 'h': '15:30', 'borrado': None})
        pg.select_option('#dlg-f select[name=d]', '6'); pg.click('#dlg-f .prim'); pg.wait_for_timeout(700)
        ok('3 · tras moverla, el aviso de mismo lugar desaparece', plan(pg, 'mv-m2')['d'] == 6 and pg.locator('#t-falta button[data-a=mover]').count() == 0 and not re.search(r'(same place loaded twice|mismo lugar cargado dos veces)', pg.inner_text('#t-falta')), pg.inner_text('#t-falta')[:200])
        # 4 · acceso desde tarea contra plan
        pg.evaluate("document.querySelectorAll('#t-falta details').forEach(d => d.open = true)")
        av = pg.locator('#t-falta .aviso-fecha-tarea')
        ok('4 · la tarea que dice «lun 17» avisa y trae «Mover la actividad»', av.count() >= 1 and bool(re.search(r'(Move the activity|Mover la actividad)', av.first.inner_text())), av.first.inner_text() if av.count() else '')
        pg.evaluate("document.querySelector('#t-falta .aviso-fecha-tarea').scrollIntoView({block:'center'})"); foto(pg, f'falta_tarea_{sfx}')
        pg.locator('#t-falta button[data-a=mover-act]').first.click(); pg.wait_for_timeout(500)
        ok('4 · abre la actividad del plan con el foco en el selector', dlg_abierto(pg) and 'Caracalla' in pg.input_value('#dlg-f [name=txt]') and pg.evaluate("document.activeElement && document.activeElement.name") == 'd')
        ok('4 · NO selecciona el día de la tarea: sigue el día del plan (16)', pg.input_value('#dlg-f select[name=d]') == '16')
        t17 = next((o['t'] for x in grupos(pg) for o in x['ops'] if o['v'] == 17), '')
        ok('4 · el 17 queda resaltado como «el día que dice tu tarea»', bool(re.search(r'(the day your task says|el día que dice tu tarea)', t17)), t17)
        foto(pg, f'mover_tarea_{sfx}')
        pg.select_option('#dlg-f select[name=d]', '17'); pg.click('#dlg-f .prim'); pg.wait_for_timeout(700)
        ok('4 · al guardar el 17 el aviso de fecha distinta desaparece', plan(pg, 'mv-v')['d'] == 17 and pg.locator('#t-falta .aviso-fecha-tarea').count() == 0, pg.locator('#t-falta .aviso-fecha-tarea').count())
        ok('sin errores', not errs, errs[:3]); c.close()
    # 5 · v49: la reserva de una actividad movida de día queda marcada (reservado_d), con la columna y sin ella
    print('--- 5 · reservado_d: marca permanente, con columna y sin columna')
    def fila(pg, i): return pg.evaluate("id => { const p = window.__it27.E.plan.find(x => x.id === id); return p ? { d: p.d, reservado: p.reservado ?? null, tiene: 'reservado_d' in p, rd: p.reservado_d ?? null } : null }", i)
    def editar(pg, i): pg.evaluate("id => [...document.querySelectorAll('[data-plan]')].find(b => b.dataset.plan === id).click()", i); pg.wait_for_timeout(400)
    def guardar(pg): pg.click('#dlg-f .prim'); pg.wait_for_timeout(700)
    def deshacer(pg): pg.evaluate("[...document.querySelectorAll('#toast button')].find(b => /(Undo|Deshacer)/.test(b.innerText)).click()"); pg.wait_for_timeout(700)
    def ir_dia(pg, d): pg.evaluate(f"document.querySelector('#dias [data-d=\"{d}\"]').click()"); pg.wait_for_timeout(400)
    def tarjeta(pg, i): return pg.evaluate("id => { const b = document.querySelector('#dia [data-plan=\"' + id + '\"]'); const c = b && (b.closest('.paso, .pasox') || b.parentElement); return c ? { t: c.innerText, otro: !!c.querySelector('.chip.res-otro'), ok: !!c.querySelector('.chip.ok.res') } : null; }", i)
    def reservas_txt(pg):
        tab(pg, 'mas'); pg.evaluate("document.querySelector('#t-mas [data-sub=\"reservas\"]')?.click()"); pg.wait_for_timeout(500)
        return pg.evaluate("({ t: document.querySelector('#t-mas')?.innerText || '', otro: document.querySelectorAll('#t-mas .chip.res-otro').length })")
    for ancho, idioma, col in [(360, 'en', True), (390, 'es', True), (360, 'es', False), (390, 'en', False)]:
        es = idioma == 'es'; et = f'[{idioma} {ancho}px {"con columna" if col else "sin columna"}]'
        c, pg, errs = abrir(b, ancho, idioma, 'osv')
        if not col: pg.evaluate("window.__it27.sinColumnas.add('reservado_d')")
        cambio(pg, 'plan', {'id': 'rv-a', 'd': 4, 'h': '10:00', 'dur_min': 60, 'quien': 'ambos', 'txt': 'Galería Borghese', 'reservado': 'ABC123'})
        ir_dia(pg, 4); editar(pg, 'rv-a')
        ok(f'5 {et} el formulario {"trae" if col else "NO trae"} la casilla «La reserva ya es para este día»', (pg.locator('#dlg-f [name=reservado_hoy]').count() == 1) == col, pg.locator('#dlg-f [name=reservado_hoy]').count())
        pg.select_option('#dlg-f select[name=d]', '6'); guardar(pg); t = pg.inner_text('#toast')
        f1 = fila(pg, 'rv-a')
        ok(f'5 {et} mover de día guarda el día nuevo {"y reservado_d = día original en la misma escritura" if col else "sin tocar la columna (la fila no trae reservado_d)"}', f1['d'] == 6 and (f1['rd'] == 4 if col else not f1['tiene']), f1)
        ok(f'5 {et} el aviso sigue diciendo que la reserva es del 4 de mayo', bool(re.search(r'(The booking is still for May 4|La reserva sigue siendo del 4 de mayo)', t)), t)
        ir_dia(pg, 6); tj = tarjeta(pg, 'rv-a')
        if col:
            ok(f'5 {et} la tarjeta del día nuevo dice «{"Reserva del 4 de mayo: cámbiala" if es else "Booking for May 4: change it"}», en ámbar y sin «Reservado» verde', tj and tj['otro'] and not tj['ok'] and ('Reserva del 4 de mayo: cámbiala' if es else 'Booking for May 4: change it') in tj['t'], tj)
            ok(f'5 {et} el chip ámbar cabe en el ancho', pg.evaluate("[...document.querySelectorAll('#dia .chip.res-otro')].every(e => e.getBoundingClientRect().right <= innerWidth && document.documentElement.scrollWidth <= innerWidth)"))
            rv = reservas_txt(pg)
            ok(f'5 {et} en Viaje > Reservas sale el mismo chip ámbar, no «Reservado»', rv['otro'] == 1 and ('Reserva del 4 de mayo: cámbiala' if es else 'Booking for May 4: change it') in rv['t'], rv['t'][:300])
            tab(pg, 'falta'); pg.evaluate("document.querySelectorAll('#t-falta details').forEach(d => d.open = true)"); pg.wait_for_timeout(300)
            ok(f'5 {et} en Falta cuenta como pendiente de reservar', bool(re.search(r'(the booking is for May 4: change it|la reserva es del 4 de mayo: cámbiala)', pg.inner_text('#t-falta'))), pg.inner_text('#t-falta')[:300])
        else:
            ok(f'5 {et} sin la columna se comporta como antes: «Reservado» verde y nada pendiente', tj and tj['ok'] and not tj['otro'], tj)
            tab(pg, 'falta'); ok(f'5 {et} sin la columna no sale ningún pendiente de reserva por mover de día', not re.search(r'(booking is for|la reserva es del)', pg.inner_text('#t-falta')), pg.inner_text('#t-falta')[:200])
        ok(f'5 {et} sin errores de consola', not errs, errs[:3])
        if not col: c.close(); continue
        # deshacer restaura también reservado_d (aquí vuelve a no tener marca)
        ir_dia(pg, 6); editar(pg, 'rv-a'); pg.select_option('#dlg-f select[name=d]', '7'); guardar(pg)
        f2 = fila(pg, 'rv-a'); ok(f'5 {et} mover otra vez conserva el día de la reserva (sigue 4)', f2['d'] == 7 and f2['rd'] == 4, f2)
        deshacer(pg); f3 = fila(pg, 'rv-a'); ok(f'5 {et} deshacer restaura día y reservado_d (6 y 4)', f3['d'] == 6 and f3['rd'] == 4, f3)
        # regresarla al día original borra la marca sola
        ir_dia(pg, 6); editar(pg, 'rv-a'); pg.select_option('#dlg-f select[name=d]', '4'); guardar(pg)
        f4 = fila(pg, 'rv-a'); ok(f'5 {et} devolverla al día original pone reservado_d en null', f4['d'] == 4 and f4['rd'] is None, f4)
        # primera vez + deshacer: reservado_d vuelve a null
        ir_dia(pg, 4); editar(pg, 'rv-a'); pg.select_option('#dlg-f select[name=d]', '6'); guardar(pg); deshacer(pg); f5 = fila(pg, 'rv-a')
        ok(f'5 {et} mover y deshacer deja d=4 y reservado_d=null', f5['d'] == 4 and f5['rd'] is None, f5)
        # la casilla «La reserva ya es para este día»
        ir_dia(pg, 4); editar(pg, 'rv-a'); pg.select_option('#dlg-f select[name=d]', '6'); guardar(pg)
        ir_dia(pg, 6); editar(pg, 'rv-a'); ok(f'5 {et} el formulario avisa para qué día se hizo la reserva', bool(re.search(r'(booking was made for May 4|reserva se hizo para el 4 de mayo)', pg.inner_text('#dlg-f'))), pg.inner_text('#dlg-f')[:300])
        pg.check('#dlg-f [name=reservado_hoy]'); guardar(pg); f6 = fila(pg, 'rv-a'); tj = tarjeta(pg, 'rv-a')
        ok(f'5 {et} la casilla pone reservado_d en null y la tarjeta vuelve a «Reservado» verde', f6['rd'] is None and f6['d'] == 6 and tj and tj['ok'] and not tj['otro'], [f6, tj])
        # borrar el código y desmarcar la reserva limpia reservado_d
        ir_dia(pg, 6); editar(pg, 'rv-a'); pg.select_option('#dlg-f select[name=d]', '5'); guardar(pg)
        ok(f'5 {et} (preparación) otra marca: reservado_d = 6', fila(pg, 'rv-a')['rd'] == 6, fila(pg, 'rv-a'))
        ir_dia(pg, 5); editar(pg, 'rv-a'); pg.fill('#dlg-f [name=reservado]', ''); pg.uncheck('#dlg-f [name=reservado_si]'); guardar(pg); f7 = fila(pg, 'rv-a')
        ok(f'5 {et} quitar la reserva limpia reservado_d', f7['reservado'] is None and f7['rd'] is None, f7)
        ok(f'5 {et} sin errores de consola al final', not errs, errs[:3]); c.close()
    b.close()
print(f'\n{ok_n} bien, {fallas} fallas'); sys.exit(1 if fallas else 0)
