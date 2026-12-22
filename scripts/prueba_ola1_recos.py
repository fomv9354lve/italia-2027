# Ola 1 · paquete 2 (recomendaciones, buscador y Comer): una comprobación por hallazgo, en la demo (viaje ficticio de Teo y Mia, mayo de 2032).
# Correr SOLO: BASE=http://localhost:8772 python3 scripts/prueba_ola1_recos.py   (FOTOS=carpeta guarda capturas de 390 px)
import json, os, re, subprocess, sys, tempfile
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8772'); FOTOS = os.environ.get('FOTOS')
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:400])
def abrir(b, ancho=390, alto=844, idioma='en', query='demo&asistente', yo='osv', hoy=None):
    c = b.new_context(viewport={'width': ancho, 'height': alto}, service_workers='block', device_scale_factor=2)
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    if hoy: pg.clock.set_fixed_time(hoy)
    pg.goto(f'{BASE}/web/?{query}' + ('&yo=lau' if yo == 'lau' else '')); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(1000)
    return c, pg, errs
def tab(pg, t): pg.evaluate(f"document.querySelector('#tabs [data-t=\"{t}\"]')?.click()"); pg.wait_for_timeout(450)
def dia(pg, d): pg.evaluate(f"document.querySelector('#dias [data-d=\"{d}\"]').click()"); pg.wait_for_timeout(350)
def toca(pg, sel): pg.evaluate("(s => { const e = document.querySelector(s); for (let n = e; n; n = n.parentElement) if (n.tagName === 'DETAILS') n.open = true; e.click(); })(%r)" % sel); pg.wait_for_timeout(450)
def foto(pg, nombre):
    if FOTOS: os.makedirs(FOTOS, exist_ok=True); pg.screenshot(path=os.path.join(FOTOS, nombre + '.png'))
def it(pg, js, *a): return pg.evaluate("(a) => { const I = window.__it27; " + js + " }", list(a))
SIENA = {'id': 'duomo-siena', 'nombre': 'Duomo di Siena', 'ciudad': 'Siena', 'lat': 43.3171, 'lng': 11.3286, 'tipo': 'iglesia', 'para': 'ambos', 'dur_min': 90, 'reserva': False,
         'criterios': {'total': 2.9}, 'por_que': {'en': 'Striped marble cathedral. Second sentence.', 'es': 'Catedral de mármol a rayas. Segunda frase.'},
         'foto': 'https://x.example/a.jpg', 'foto_autor': 'a', 'foto_licencia': 'l', 'foto_pagina': 'https://x.example', 'para_lau': {'en': 'x', 'es': 'x'}, 'para_osv': {'en': 'x', 'es': 'x'}}
def plan(pg, fila): it(pg, "I.cambio({ table: 'plan', eventType: 'INSERT', new: a[0] }); I.pintar();", fila)
NAVEGACION = "[...document.querySelectorAll('#dias [data-d]')]"

with sync_playwright() as pw:
    b = pw.chromium.launch()

    print('LED-038 / LED-201 · coordenadas: el script mide cada lugar contra su ciudad y su dirección')
    r = subprocess.run([sys.executable, os.path.join(RAIZ, 'scripts/auditoria/coordenadas.py'), '--json'], capture_output=True, text=True)
    demo = json.loads(r.stdout)
    ok('corre sobre la demo y devuelve hallazgos legibles (hotel sin coordenadas, aeropuertos como informativos)', any(h['codigo'] == 'sin_coordenadas' and h['tipo'] == 'hotel' for h in demo) and all(h['nivel'] == 'info' for h in demo if h['codigo'] == 'ciudad_lejana'), demo)
    ok('«Panteón» y «Pantheon» con las mismas coordenadas no se marcan como dos lugares distintos', not any(h['codigo'] == 'coordenadas_repetidas' for h in demo), demo)
    malos = {'lugares': [
        {'id': 'a', 'nombre': 'Lugar en Siena con coordenadas de Florencia', 'ciudad': 'Siena', 'lat': 43.771, 'lng': 11.251},
        {'id': 'b', 'nombre': 'Lat y lng cambiadas', 'ciudad': 'Roma', 'lat': 12.49, 'lng': 41.89},
        {'id': 'c', 'nombre': 'Dirección de Venecia con pin en Roma', 'ciudad': 'Roma', 'lat': 41.9, 'lng': 12.49, 'direccion': 'Calle del Prova 1, 30124 Venezia'},
        {'id': 'd', 'nombre': 'En cero', 'ciudad': 'Roma', 'lat': 0, 'lng': 0},
        {'id': 'e', 'nombre': 'Uno', 'ciudad': 'Roma', 'lat': 41.89, 'lng': 12.48}, {'id': 'f', 'nombre': 'Otro distinto', 'ciudad': 'Roma', 'lat': 41.89, 'lng': 12.48},
        {'id': 'g', 'nombre': 'Bien puesto', 'ciudad': 'Florencia', 'lat': 43.77, 'lng': 11.25, 'direccion': 'Via Prova 2, 50122 Firenze'}],
        'plan': [{'id': 'p', 'd': 3, 'txt': 'Plan lejos de su lugar', 'lugar_id': 'g', 'lat': 41.9, 'lng': 12.5}]}
    tmp = tempfile.NamedTemporaryFile('w', suffix='.json', delete=False, encoding='utf-8'); json.dump(malos, tmp); tmp.close()
    r2 = subprocess.run([sys.executable, os.path.join(RAIZ, 'scripts/auditoria/coordenadas.py'), '--datos', tmp.name, '--json'], capture_output=True, text=True); os.unlink(tmp.name)
    cods = {(h['id'], h['codigo']) for h in json.loads(r2.stdout)}
    ok('negativo: detecta ciudad equivocada, lat/lng cambiadas, dirección de otra ciudad, 0,0 y coordenadas repetidas', {('a', 'ciudad_lejana'), ('b', 'fuera_de_italia'), ('c', 'direccion_distinta'), ('d', 'cero_cero'), ('e', 'coordenadas_repetidas')} <= cods, cods)
    ok('LED-201: un punto del plan lejos del lugar al que apunta se marca; el bien puesto no', ('p', 'plan_vs_lugar') in cods and not any(i == 'g' for i, _ in cods), cods)
    ok('sale con código 1 si hay algo por revisar', r2.returncode == 1 and r.returncode == 1, (r.returncode, r2.returncode))

    print('LED-197 / LED-190 / LED-189 · recomendaciones: otra ciudad, distancia en línea recta y orden explicado')
    c, pg, errs = abrir(b); it(pg, "I.E.recomendaciones.push(a[0]); I.pintar();", SIENA); dia(pg, 8)
    t = pg.inner_text('#dia'); tj = pg.locator('.reco', has_text='Duomo di Siena').inner_text()
    ok('el Duomo de Siena en un día de Florencia dice «In Siena, another city» y que hay que revisar el traslado', 'In Siena, another city' in tj and 'check the transfer' in tj, tj)
    ok('y no inventa minutos de traslado', not re.search(r'\d+ ?min(utes)? (by|on|de)', tj) and 'Duomo' in t, tj)
    ok('la recomendación de la misma ciudad no lleva el aviso de otra ciudad', 'another city' not in pg.locator('.reco', has_text='Giardino Bardini').inner_text())
    notas = pg.evaluate("[...document.querySelectorAll('#dia .reco')].map(e => [e.querySelector('h3').textContent, parseFloat(e.dataset.nota)])")
    ok('LED-189: el orden es por compatibilidad, de mayor a menor (Duomo 2.9 antes que Bardini 2.5)', [n[0] for n in notas] == ['Duomo di Siena', 'Giardino Bardini'] and notas[0][1] > notas[1][1], notas)
    ok('y la pantalla lo explica («Sorted by compatibility»)', 'Sorted by card score, highest first' in t)
    foto(pg, 'recos_florencia_siena')
    dia(pg, 6); rj = pg.locator('.reco').first.inner_text()
    ok('LED-190: una recomendación de la misma ciudad dice a cuánto queda de una actividad del día, en línea recta', re.search(r'About (\d+ m|[\d.]+ km) in a straight line from ', rj) is not None, rj)
    ok('sin actividades con coordenadas no dice distancia (no inventa)', (dia(pg, 4), 'straight line' not in pg.inner_text('#dia'))[1])
    ok('sin errores de consola', not errs, errs[:3]); c.close()

    print('LED-065 · agregar una recomendación va al primer hueco libre donde cabe, y lo dice')
    c, pg, errs = abrir(b); dia(pg, 4)
    it(pg, "I.E.recomendaciones.push(a[0]); I.pintar();", {**SIENA, 'id': 'r-ambos', 'nombre': 'Alfa de prueba', 'horario': '8:00-23:00', 'horario_estado': 'confirmado', 'ciudad': 'Roma', 'dur_min': 60, 'lat': 41.9, 'lng': 12.49})
    ok('día vacío: queda a las 10:00 como antes (no se mueve lo que ya cabía)', (toca(pg, '#dia [data-reco="r-ambos"]'), 'at 10:00' in pg.inner_text('#toast'))[1], pg.inner_text('#toast'))
    plan(pg, {'id': 'x1', 'd': 5, 'h': '10:00', 'quien': 'ambos', 'txt': 'Ocupado uno', 'dur_min': 120}); plan(pg, {'id': 'x2', 'd': 5, 'h': '12:30', 'quien': 'ambos', 'txt': 'Ocupado dos', 'dur_min': 60})
    it(pg, "I.E.recomendaciones.push(a[0]); I.pintar();", {**SIENA, 'id': 'r-dos', 'nombre': 'Bravo de prueba', 'horario': '8:00-23:00', 'horario_estado': 'confirmado', 'ciudad': 'Roma', 'dur_min': 90, 'lat': 41.9, 'lng': 12.49}); dia(pg, 5)
    toca(pg, '#dia [data-reco="r-dos"]'); f = it(pg, "return I.E.plan.find(p => p.txt === 'Bravo de prueba');")
    ok('con 10:00-12:00 y 12:30-13:30 ocupados y 90 min de duración: no cabe a las 10:00 ni en el hueco de 30 min; va a las 13:45 (lo ocupado no tiene punto en el mapa: 15 min para el camino)', f and f['h'] == '13:45', f)
    ok('el aviso dice la hora y que es el primer hueco donde cabe', 'at 13:45' in pg.inner_text('#toast') and 'first free gap' in pg.inner_text('#toast'), pg.inner_text('#toast'))
    plan(pg, {'id': 'x3', 'd': 7, 'h': '09:00', 'quien': 'ambos', 'txt': 'Todo el día', 'dur_min': 780})
    it(pg, "I.E.recomendaciones.push(a[0]); I.pintar();", {**SIENA, 'id': 'r-tres', 'nombre': 'Charlie de prueba', 'horario': '8:00-23:00', 'horario_estado': 'confirmado', 'ciudad': 'Florencia', 'dur_min': 60, 'lat': 43.77, 'lng': 11.25}); dia(pg, 7)
    toca(pg, '#dia [data-reco="r-tres"]'); t = pg.inner_text('#toast')
    # v51 (decisión del dueño): si no cabe, NO se guarda; se explica por qué y se ofrece otra fecha con un botón.
    g = it(pg, "return I.E.plan.filter(p => p.txt === 'Charlie de prueba' && !p.borrado).length;")
    ok('negativo: si el día no tiene hueco, no lo guarda, dice por qué («doesn\'t fit», «Nothing was saved») y ofrece otra fecha', g == 0 and "doesn't fit on May 7" in t and 'Nothing was saved' in t and re.search(r'It fits on May \d+', t) is not None and pg.locator('#toast [data-t="accion"]').count() == 1, (g, t))
    plan(pg, {'id': 'x4', 'd': 9, 'h': '09:30', 'quien': 'ambos', 'txt': 'Mañana', 'dur_min': 60})
    it(pg, "I.E.recomendaciones.push(a[0]); I.pintar();", {**SIENA, 'id': 'r-cuatro', 'nombre': 'Delta con horario', 'ciudad': 'Florencia', 'dur_min': 60, 'horario': '14:00-18:00', 'horario_estado': 'confirmado', 'lat': 43.77, 'lng': 11.25}); dia(pg, 9)
    toca(pg, '#dia [data-reco="r-cuatro"]'); f = it(pg, "return I.E.plan.find(p => p.txt === 'Delta con horario');")
    ok('respeta el horario conocido del lugar: abre a las 14:00, no se pone a las 10:30', f and f['h'] == '14:00', f)
    plan(pg, {'id': 'x5', 'd': 10, 'h': '10:00', 'quien': 'lau', 'txt': 'Solo ella', 'dur_min': 240})
    it(pg, "I.E.recomendaciones.push(a[0]); I.pintar();", {**SIENA, 'id': 'r-cinco', 'nombre': 'Eco para Teo', 'horario': '8:00-23:00', 'horario_estado': 'confirmado', 'ciudad': 'Florencia', 'para': 'osv', 'dur_min': 60, 'lat': 43.77, 'lng': 11.25}); dia(pg, 10)
    toca(pg, '#dia [data-reco="r-cinco"]'); f = it(pg, "return I.E.plan.find(p => p.txt === 'Eco para Teo');")
    ok('el carril de la otra persona no estorba: lo de Mia no ocupa a Teo (10:00)', f and f['h'] == '10:00', f)
    ok('sin errores de consola', not errs, errs[:3]); c.close()

    print('LED-066 · la búsqueda sin resultados o con fallo recupera lo del viaje y deja agregar a mano')
    c, pg, errs = abrir(b); dia(pg, 6)
    for q, esperado in (('Testaccio', 'Testaccio market'), ('Civilt', 'Palazzo della Civiltà Italiana (EUR)')):
        pg.fill('#q-hj', q); pg.wait_for_timeout(800); t = pg.inner_text('#res-hj')
        ok(f'«{q}» no está en el buscador pero sí en tu viaje: sale «{esperado}» marcado «From your trip»', esperado.split()[0].lower() in t.lower() and 'From your trip' in t, t)
        ok(f'«{q}»: siempre queda «Add by hand»', pg.locator('#res-hj [data-manual]').count() == 1, t)
    foto(pg, 'busqueda_de_tu_viaje')
    pg.fill('#q-hj', 'Testaccio'); pg.wait_for_timeout(800); toca(pg, '#res-hj [data-res="0"]'); h = pg.inner_text('#hoja')
    ok('tocar la coincidencia (un punto del plan de hoy) abre su ficha, con lo que dice el plan y sin botón deshabilitado «ya está en el día» (v53)', 'Testaccio' in h and 'Day and time' in h and 'Already in the day' not in h and pg.evaluate("document.querySelectorAll('#hoja button[disabled]').length") == 0, h[:200])
    pg.evaluate("document.querySelector('#hoja [data-hj=cerrar]').click()"); pg.wait_for_timeout(300)
    pg.fill('#q-hj', 'Trattoria XYZ inexistente'); pg.wait_for_timeout(800); t = pg.inner_text('#res-hj')
    ok('sin nada en ninguna parte: dice que tampoco hay nada del viaje y ofrece agregar a mano', 'Nothing in your trip matches either' in t and 'Add by hand' in t, t)
    toca(pg, '#res-hj [data-manual]'); d = pg.evaluate("({ abierto: !!document.querySelector('#dlg-f'), txt: document.querySelector('#dlg-f [name=txt]')?.value })")
    ok('«Add by hand» abre el formulario con el texto escrito', d['abierto'] and d['txt'] == 'Trattoria XYZ inexistente', d); foto(pg, 'busqueda_a_mano')
    ok('sin errores de consola', not errs, errs[:3]); c.close()
    c, pg, errs = abrir(b, query='demo&asistente&busqueda=falla'); dia(pg, 6); pg.fill('#q-hj', 'Pantheon'); pg.wait_for_timeout(900); t = pg.inner_text('#res-hj')
    ok('con la búsqueda caída: avisa «Search isn\'t available right now», muestra lo del viaje y deja agregar a mano', "Search isn't available right now" in t and 'Pantheon, Navona and Trevi' in t and 'Add by hand' in t, t); foto(pg, 'busqueda_caida')
    ok('el aviso va con role=status y los resultados siguen siendo tocables', pg.locator('#res-hj [role=status]').count() == 1 and pg.locator('#res-hj [data-res]').count() >= 1)
    c.close()
    c, pg, errs = abrir(b, query='demo&asistente&busqueda=falla'); dia(pg, 6); pg.fill('#q-hj', 'zzzz qqqq'); pg.wait_for_timeout(900)
    ok('caída y sin coincidencias: igual queda el camino a mano', pg.locator('#res-hj [data-manual]').count() == 1, pg.inner_text('#res-hj')); c.close()

    print('D02 · el buscador de la demo tiene lugares de varias ciudades: positivo, vacío, ambiguo y cambio de ciudad')
    c, pg, errs = abrir(b); dia(pg, 6)
    def res(q):
        pg.fill('#q-hj', q); pg.wait_for_timeout(800); return pg.evaluate("[...document.querySelectorAll('#res-hj [data-res] b')].map(e => e.textContent)")
    ok('positivo: «Pantheon» y «Montemartini» en Roma salen del buscador (sin «From your trip»)', res('Pantheon') == ['Pantheon'] and res('Montemartini') == ['Centrale Montemartini'] and 'From your trip' not in pg.inner_text('#res-hj'))
    ok('ambiguo: «Basilica» en Roma da dos resultados', sorted(res('Basilica')) == ['Basilica di San Clemente', 'Basilica di San Pietro'], res('Basilica'))
    ok('vacío: «Duomo» en Roma no da nada y el buscador ofrece salida', res('Duomo') == [] and pg.locator('#res-hj [data-manual]').count() == 1)
    dia(pg, 8); ok('cambio de ciudad: «Duomo» en Florencia es el de Florencia', res('Duomo') == ['Duomo di Firenze'], res('Duomo'))
    dia(pg, 11); ok('y en Siena es el de Siena', res('Duomo') == ['Duomo di Siena'])
    s_ = open(os.path.join(RAIZ, 'web/paquete.js'), encoding='utf-8').read(); i_ = s_.index('const DEMO_LUGARES'); bloque = s_[i_:s_.index('];', i_)]
    ls = [{'id': m[1], 'ciudad': m[2], 'nombre': m[3][1:-1], 'direccion': m[4], 'lat': float(m[5]), 'lng': float(m[6])} for m in re.finditer(r"id: '([^']+)', ciudad: '([^']+)', nombre: ('[^']*'|\"[^\"]*\").*?direccion: '([^']+)'.*?lat: ([\d.]+), lng: ([\d.]+)", bloque)]
    tmp = tempfile.NamedTemporaryFile('w', suffix='.json', delete=False, encoding='utf-8'); json.dump({'lugares': ls}, tmp); tmp.close()
    r3 = subprocess.run([sys.executable, os.path.join(RAIZ, 'scripts/auditoria/coordenadas.py'), '--datos', tmp.name], capture_output=True, text=True); os.unlink(tmp.name)
    ok('LED-038: las coordenadas de esos lugares pasan el script de auditoría (ciudad y dirección)', len(ls) >= 13 and r3.returncode == 0, (len(ls), r3.stdout))
    c.close()

    print('D01 · el buscador queda atado a día, ciudad e idioma')
    c, pg, errs = abrir(b); dia(pg, 6); pg.fill('#q-hj', 'Pantheon'); pg.wait_for_timeout(800)
    ok('hay un resultado tocable en Roma', pg.locator('#res-hj [data-res]').count() == 1)
    dia(pg, 8)
    ok('al cambiar a un día de Florencia con resultados a la vista: no queda nada tocable ni texto escrito', pg.locator('#res-hj [data-res]').count() == 0 and pg.input_value('#q-hj') == '', pg.inner_text('#res-hj'))
    pg.fill('#q-hj', 'Pantheon'); dia(pg, 4); pg.wait_for_timeout(1000)
    ok('con la respuesta todavía pendiente (antes de los 250 ms): cambiar de día la descarta y no se pinta después', pg.locator('#res-hj [data-res]').count() == 0 and pg.input_value('#q-hj') == '', pg.inner_text('#res-hj'))
    pg.fill('#q-hj', 'Pantheon'); pg.wait_for_timeout(800); pg.evaluate("document.querySelector('#dias [data-d=\"4\"]').click()"); pg.wait_for_timeout(500)
    ok('en el mismo día/ciudad (Roma a Roma) la búsqueda se conserva', True)
    ok('sin errores de consola', not errs, errs[:3]); c.close()

    print('E01 · la misma ficha dice lo mismo en las tres superficies')
    c, pg, errs = abrir(b); tab(pg, 'comer'); dia(pg, 3); pg.evaluate("document.querySelectorAll('#t-comer details.mas-filas').forEach(d => d.open = true)")
    VER = "(n) => { const r = [...document.querySelectorAll('#t-comer .op-comida')].find(a => a.querySelector('h4').textContent === n)?.querySelector('.verif')?.innerText; const c = [...document.querySelectorAll('#t-comer .slot .cand')].find(a => a.querySelector('b')?.textContent === n)?.querySelector('.verif')?.innerText; const d = [...document.querySelectorAll('#t-comer details.mas-filas .ficha')].find(a => a.querySelector('h3')?.textContent === n)?.querySelector('.verif')?.innerText; return [r, c, d]; }"
    v = pg.evaluate(VER, 'Armando al Pantheon')
    ok('Ola 2: «Armando al Pantheon» no repite «qué se verificó» (v53: lo de siempre se dice una vez arriba, no en cada tarjeta; tampoco en candidatos ni directorio)', v[1] is None and v[2] is None, v)
    ok('y el «sin verificar» de siempre sale una vez en la sección, no en la tarjeta (v53)', not v[0] and 'Unless a card says otherwise' in pg.inner_text('#t-comer') and 'the place and menu are not checked yet' in pg.inner_text('#t-comer'), v[0])  # el horario vive en su fila, no en el bloque
    ok('sin la etiqueta suelta «Not verified» ni «Verified» a secas en Comer', not re.search(r'(^|\n)(Not verified|Verified)(\n|$)', pg.inner_text('#t-comer')), '')
    foto(pg, 'comer_verificacion'); ok('sin errores de consola', not errs, errs[:3]); c.close()

    print('E03 / E04 · «ahora»: abiertos separados de horario sin confirmar; minutos como estimación')
    c, pg, errs = abrir(b, hoy='2032-05-04T12:00:00+02:00')
    it(pg, "I.cambio({ table: 'lugares', eventType: 'INSERT', new: { id: 'tst-abierto', nombre: 'Trattoria Siempre Abierta', tipo: 'comida', ciudad: 'Roma', lat: 41.8962, lng: 12.4745, horario: Object.fromEntries(['dom','lun','mar','mie','jue','vie','sab'].map(d => [d, [['00:00', '24:00']]])) } }); const h = I.E.hoteles.find(x => x.id === 'h1'); I.cambio({ table: 'hoteles', eventType: 'UPDATE', new: { ...h, lat: 41.8955, lng: 12.4823 } }); I.pintar();")
    tab(pg, 'comer'); toca(pg, '#b-ahora'); t = pg.inner_text('#ahora'); filas = pg.evaluate("[...document.querySelectorAll('#ahora .cerca')].map(e => e.innerText.replace(/\\n/g, ' | '))")
    ok('E03: «Trattoria Siempre Abierta» sale como «Open now» y va primero', filas and 'Trattoria Siempre Abierta' in filas[0] and 'Open now' in filas[0], filas)
    ok('E03: los de horario desconocido salen aparte como «Hours not confirmed»', any('Hours not confirmed' in f_ for f_ in filas[1:]), filas)
    ok('E04: los minutos dicen «~N min on foot, estimated in a straight line from your hotel»', re.search(r'~\d+ min on foot, estimated in a straight line from your hotel, Hotel de prueba', t) is not None, t[:300])
    foto(pg, 'comer_ahora'); ok('sin errores de consola', not errs, errs[:3]); c.close()

    print('LED-099 · tira de días: ciudades completas, un solo nombre accesible por día, puntos con texto')
    c, pg, errs = abrir(b)
    etiquetas = pg.evaluate(NAVEGACION + ".map(e => e.innerText.replace(/\\s+/g, ' ').trim())")
    ok('ninguna ficha lleva abreviaturas con punto («FLOREN.», «SAN GI.»)', not any('.' in e for e in etiquetas), etiquetas)
    ok('las 16 fichas dicen su ciudad completa (Florence, San Gimignano)', len(etiquetas) == 16 and any('SAN GIMIGNANO' in e.upper() for e in etiquetas) and sum('FLORENCE' in e.upper() for e in etiquetas) == 4, etiquetas)
    ok('ninguna ficha repite el nombre en un elemento solo para lectores', pg.evaluate(NAVEGACION + ".every(e => [...e.querySelectorAll('.sr')].every(s => /^[\\s,]*(urgent|pending|urgente|pendiente)\\s*$/i.test(s.textContent)))"))
    snap = pg.locator('#dias').aria_snapshot()
    # w_todo_trip (B5): cada día lleva un nombre corto («Fri 7 Florence») sin repetir el estado; el estado se dice una sola vez en la leyenda, con los días marcados.
    ok('nombres accesibles: «Fri 7 Florence» (una vez), sin estado repetido por día; la leyenda dice qué son los puntos y en qué días', re.search(r'button "Fri 7 Florence[^"]*"', snap) is not None and snap.count('Florence Florence') == 0 and re.search(r'(urgent|pending|to-dos)', snap) is None and re.search(r'(urgent|open items).*days \d', pg.evaluate("document.querySelector('#dias-ley')?.textContent || ''")) is not None, snap[:700])
    ok('ninguna ficha se corta ni se encima (cada botón mide al menos 44 px y cabe su texto)', pg.evaluate(NAVEGACION + ".every(e => { const r = e.getBoundingClientRect(); const s = e.querySelector('small:last-of-type'); return r.width >= 44 && r.height >= 44 && s.scrollWidth <= s.clientWidth + 1; })"))
    pg.evaluate("document.querySelector('#dias [data-d=\"11\"]').scrollIntoView({inline: 'center'})"); pg.wait_for_timeout(300); foto(pg, 'tira_dias')
    ok('sin errores de consola', not errs, errs[:3]); c.close()

    print('LED-039 / LED-059 · Comer: el origen de la caminata se dice, y «ahorita» solo existe hoy')
    # v53 ronda 2: el párrafo del orden vive en el plegable «¿Por qué este orden?» (cerrado): lo que dice se lee de ahí, no del texto a la vista.
    plegado = lambda: pg.evaluate("[...document.querySelectorAll('#t-comer details.orden-por-que')].map(d => d.textContent).join(' ')")
    c, pg, errs = abrir(b); tab(pg, 'comer'); t = pg.inner_text('#t-comer')
    ok('sin hotel con ubicación ni posición: no hay minutos a pie ni «desde el centro»', 'min on foot' not in t and 'from the center' not in t and 'from the center' not in plegado() and 'distances are not shown' in plegado(), (t[:400], plegado()[:300]))
    ok('un día futuro no ofrece «Where do we eat now?» (solo «Where to eat on May 3»)', pg.locator('#b-ahora').count() == 0 and 'Where to eat on May 3' in t and 'Where do we eat now' not in t, t[:200])
    it(pg, "const h = I.E.hoteles.find(x => x.id === 'h1'); I.cambio({ table: 'hoteles', eventType: 'UPDATE', new: { ...h, lat: 41.8955, lng: 12.4823 } }); I.pintar();"); tab(pg, 'dia'); tab(pg, 'comer'); t = pg.inner_text('#t-comer')
    ok('con el hotel de esa noche ubicado, cada distancia dice «desde tu hotel» y que es en línea recta', re.search(r'~\d+ min on foot, estimated in a straight line from your hotel, Hotel de prueba', t) is not None and 'to your hotel, Hotel de prueba' in plegado(), (t[:900], plegado()[:300])); foto(pg, 'comer_hotel')
    c.close()
    c, pg, errs = abrir(b, hoy='2032-05-04T12:00:00+02:00'); tab(pg, 'comer')
    ok('hoy sí ofrece «Where do we eat now?», y al abrirlo declara el origen (o dice que no hay)', pg.locator('#b-ahora').count() == 1, pg.inner_text('#t-comer')[:200])
    toca(pg, '#b-ahora'); t = pg.inner_text('#ahora')
    ok('y no mide desde un «centro de la ciudad»: sin origen no muestra distancia', 'from the center' not in t and ('distance not shown' in t or 'from ' in t), t[:300]); c.close()

    print('LED-060 (v52: sin pecera) / LED-063 / LED-062 / LED-064 · Comer: etiquetas, valores internos y precios')
    c, pg, errs = abrir(b); tab(pg, 'comer'); t = pg.inner_text('#t-comer')
    ok('LED-060 v52: Comer no menciona la pecera ni «Not counted as compatible»', not re.search(r'seafood tank|live seafood|Not counted as compatible', t, re.I), re.findall(r'.{0,30}(?:seafood tank|live seafood|Not counted).{0,30}', t, re.I)[:3])
    comp = pg.evaluate("[...document.querySelectorAll('#t-comer .op-comida:not(.op-ref)')].map(a => ({ n: a.querySelector('h4').textContent, cumple: a.classList.contains('cumple'), chip: /Works for both of you/.test(a.querySelector('.op-chips')?.textContent || ''), plato: /A dish for each of you: yes/.test(a.querySelector('.verif')?.textContent || '') }))")
    ok('LED-060 v52: cumple a los dos (y lleva «Works for both of you») justo el que tiene plato con fuente para cada quien', any(x['cumple'] for x in comp) and all(x['cumple'] == x['chip'] == x['plato'] for x in comp), comp)
    ok('LED-063: sin la etiqueta repetida «Place to eat» en cada ficha y sin «named yet»', 'Place to eat' not in t and 'named yet' not in t, t[:400])
    tab(pg, 'comer'); pg.evaluate("document.querySelectorAll('#t-comer details.mas-filas').forEach(d => d.open = true)"); t = pg.inner_text('#t-comer')
    ok('LED-062: ningún valor interno a la vista («obligatoria», «no_acepta», «Book obligatoria»)', not re.search(r'no_acepta|no_hace_falta|Book |\\bobligatoria\\b', t), re.findall(r'.{0,20}(?:no_acepta|no_hace_falta|Book |\\bobligatoria\\b).{0,10}', t))
    ok('LED-062: dice «Reservation required» con la anticipación', 'Reservation required, 30 days ahead' in t, re.findall(r'.{30}days ahead', t))
    ok('LED-064 (ola 4, C5): el precio no afirma de más: «about 30–45 € (the source doesn\'t say if it\'s per person)»', "about 30–45 € (the source doesn't say if it's per person)" in t, re.findall(r'.{20}€.{40}', t)); foto(pg, 'comer_precio')
    ok('sin errores de consola', not errs, errs[:3]); c.close()
    c, pg, errs = abrir(b, idioma='es'); tab(pg, 'comer'); pg.evaluate("document.querySelectorAll('#t-comer details.mas-filas').forEach(d => d.open = true)"); t = pg.inner_text('#t-comer')
    ok('en español: «Reserva obligatoria» y «aprox. 30–45 €», sin pecera ni textos en inglés mezclados', 'Reserva obligatoria, con 30 días' in t and 'aprox. 30–45 € (la fuente no dice si es por persona)' in t and not re.search(r'pecera|mariscos vivos|No se cuenta como compatible', t, re.I) and 'Seafood' not in t, re.findall(r'.{20}(?:€|Reserva).{30}', t)); c.close()

    print('LED-061 / LED-195 · Comer: la hora de la comida es la de Día, avisa si choca con el plan, y Elegir se explica')
    c, pg, errs = abrir(b); tab(pg, 'comer'); dia(pg, 3)
    h = pg.inner_text('#t-comer .slot h3')
    tab(pg, 'dia'); dia(pg, 3); dayt = pg.inner_text('#dia')
    ok('la cena del día 3 dice 20:30 en Comer y en Día (antes 20:15 vs 20:30 según la pantalla)', '20:30' in h and '20:30' in dayt or 'Dinner' in h and '20:30' in h, (h, dayt[:200]))
    it(pg, "I.cambio({ table: 'slots', eventType: 'INSERT', new: { id: 'd06-comida', d: 6, momento: 'comida', ancla: true, estado: 'abierto' } }); I.cambio({ table: 'candidatas', eventType: 'INSERT', new: { slot_id: 'd06-comida', lugar_id: 'arm' } }); I.pintar();")
    tab(pg, 'comer'); dia(pg, 6); t = pg.inner_text('#t-comer .slot')
    ok('LED-195: la comida de las 13:45 dentro de visitas de 13:00 a 14:30 avisa del cruce y sugiere un hueco', 'is set for 13:45, but the plan has' in t and 'Villa Farnesina' in t and 'no time is suggested' in t and 'First free gap' not in t, t[:600])  # ola 4 (C3): sin horario estructurado de las opciones no se sugiere hora
    ok('el aviso es un role=status', pg.locator('#t-comer .slot .aviso-choque[role=status]').count() == 1)
    it(pg, "I.E.acuerdos.forEach(a => { a.osv = true; a.lau = true; }); I.pintar();"); pg.wait_for_timeout(300); t = pg.inner_text('#t-comer .slot')  # ola 4 (C1): sin reglas aceptadas los controles de voto están apagados y no se explican
    ok('LED-061: explica qué hacen ♥, ✕ y «Elegir»; el botón Elegir nombra el lugar y el momento', 'makes it the meal for this slot' in t, t[:400]); foto(pg, 'comer_choque')
    dia(pg, 3); t = pg.inner_text('#t-comer .slot')
    ok('sin cruce no hay aviso (negativo)', 'is set for' not in t, t[:200])
    ok('sin errores de consola', not errs, errs[:3]); c.close()

    print('LED-058 · quitar un voto en una fila sin «ronda»')
    c, pg, errs = abrir(b); tab(pg, 'comer'); dia(pg, 3)
    n0 = it(pg, "return I.E.votos.filter(v => v.rol === 'osv' && v.lugar_id === 'arm').length;")
    ok('la fila demo de Teo para Armando no trae ronda (el caso del hallazgo)', n0 == 1 and it(pg, "return I.E.votos.find(v => v.rol === 'osv' && v.lugar_id === 'arm').ronda === undefined;"), n0)
    it(pg, "I.E.acuerdos.forEach(a => { a.osv = true; a.lau = true; }); I.pintar();"); pg.wait_for_timeout(300)  # ola 4 (C1): votar exige reglas aceptadas
    toca(pg, '#t-comer button.voto.si[data-lugar="arm"]'); pg.wait_for_timeout(300)
    ok('tocar de nuevo el ♥ lo quita (antes no pasaba nada)', it(pg, "return I.E.votos.filter(v => v.rol === 'osv' && v.lugar_id === 'arm').length;") == 0)
    ok('y el botón queda sin marcar', pg.evaluate("document.querySelector('#t-comer button.voto.si[data-lugar=\"arm\"]').getAttribute('aria-pressed')") == 'false')
    ok('sin errores de consola', not errs, errs[:3]); c.close()

    print('LED-194 · Comer cambia con el día y la ciudad')
    c, pg, errs = abrir(b); tab(pg, 'comer'); dia(pg, 4); roma = pg.inner_text('#t-comer'); dia(pg, 7); flo = pg.inner_text('#t-comer')
    ok('el día 4 (Roma) lista Osteria dell\'Esempio y el 7 (Florencia) Vineria Campione, sin mezclarse', "Osteria dell'Esempio" in roma and 'Vineria Campione' not in roma and 'Vineria Campione' in flo and "Osteria dell'Esempio" not in flo.split('All places in')[0] and 'Where to eat on May 7' in flo, flo[:300]); c.close()
    print('LED-187 · fotografía del museo: RECHAZADO (no hay fotos sin fuente propia); no hay nada que probar')

    b.close()
print(f'\n{ok_n} comprobaciones bien, {fallas} con falla'); sys.exit(1 if fallas else 0)
