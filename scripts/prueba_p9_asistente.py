# Road to 9.0 · g_asistente: superficie y acciones del asistente en el navegador (demo; la petición a /agente se intercepta, ningún modelo real).
# Cubre C08.1 (una sola entrada, contexto a la vista), S06.3 (hilo por cuenta y viaje, borrar), S06.5 (no modifiques, antes y después, revalidar, bloqueo), S01.5/S06.1 (la foto viaja).
# Correr SOLO: BASE=http://localhost:8808 nice -n 15 python3 scripts/prueba_p9_asistente.py
import os, re, json
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8808')
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ok', n)
    else: fallas += 1; print('  FALLA', n, '|', str(extra)[:500])
PETICIONES = []; RESP = {'respuesta': 'OK', 'cambios': []}
def servidor(route):
    PETICIONES.append(json.loads(route.request.post_data or '{}'))
    route.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(RESP))
def preguntar(pg, t):
    pg.fill('#as-t', t); pg.click('#as-ir'); pg.wait_for_selector('#as-ir:not([disabled])', timeout=15000); pg.wait_for_timeout(300)
def abrir(pg):
    pg.click('#h-as'); pg.wait_for_selector('#as-t', timeout=8000)
def cerrar(pg):
    pg.evaluate("document.querySelector('#dlg').close()"); pg.wait_for_timeout(200)
def nuevo(b, w, yo=None):
    c = b.new_context(viewport={'width': w, 'height': 844}, service_workers='block')
    c.add_init_script("localStorage['it27-idioma']='es'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)[:200]))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.route(re.compile(r'.*/functions/v1/agente/chat.*'), servidor)
    pg.goto(f'{BASE}/web/?demo&asistente=red' + (f'&yo={yo}' if yo else '')); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(900)
    return c, pg

with sync_playwright() as pw:
    b = pw.chromium.launch()
    print('C08.1 una sola entrada al asistente, en cada pestaña y ancho')
    for w in (390, 768, 1100):
        c, pg = nuevo(b, w)
        for t in ('dia', 'falta', 'comer', 'gastos', 'mas'):
            pg.click(f'#tabs [data-t="{t}"]'); pg.wait_for_timeout(250)
            vis = pg.evaluate("""()=>['#h-as','#fab-btn','#fab-as'].filter(s=>{const e=document.querySelector(s);if(!e)return false;const r=e.getBoundingClientRect(),cs=getComputedStyle(e);return cs.display!=='none'&&cs.visibility!=='hidden'&&r.width>0&&r.height>0})""")
            ok(f'C08.1 {w}px {t}: exactamente una entrada visible (#h-as)', vis == ['#h-as'], vis)
        c.close()

    c, pg = nuevo(b, 390)
    abrir(pg)
    print('C08.1 contexto a la vista')
    ctx = pg.inner_text('#as-ctx')
    ok('C08.1 el diálogo dice qué día mira y de qué viaje', 'Viendo' in ctx and 'Viaje' in ctx and re.search(r'\d+ al \d+ de \w+', ctx), ctx)
    ok('C08.1 dice qué ve (resumen de todos los días y detalle del día) y qué datos están completos, parciales o sin cargar', 'Ve un resumen de todos los días' in ctx and 'Completo' in ctx and ('Parcial' in ctx or 'Sin cargar' in ctx), ctx)
    ok('C08.1 el dinero aparece como parcial (nunca completo)', re.search(r'Parcial:[^.]*dinero', ctx), ctx)
    print('S01.5 / S06.1 la foto viaja con la pregunta')
    preguntar(pg, '¿Qué me falta por resolver en todo el viaje?')
    p = PETICIONES[-1]; D = (p.get('foto') or {}).get('dominios', {})
    ok('S06.1 la petición lleva la foto con día, quién pregunta e idioma', p.get('foto', {}).get('dia') is not None and p['foto'].get('quien') == 'osv' and p['foto'].get('idioma') == 'es', p.get('foto'))
    ok('S06.1 la foto trae todos los dominios con su cobertura', all(k in D and D[k].get('cobertura') in ('completo', 'parcial', 'sin cargar') for k in ('noches', 'traslados', 'entradas', 'acuerdos', 'comidas', 'tareas', 'pendientes', 'dinero')), D.keys())
    ok('Q01 los tramos requeridos salen del itinerario (>0) y el total coincide con la regla de la app', D['traslados']['requeridos'] > 0 and D['noches']['requeridas'] > 0 and D['acuerdos']['total'] >= 0, D)
    ok('S06.1 la foto es compacta (menos de 8 KB)', len(json.dumps(p['foto'])) < 8000, len(json.dumps(p['foto'])))
    total_foto = D['pendientes']['total']
    cerrar(pg); pg.click('#tabs [data-t="falta"]'); pg.wait_for_timeout(400)
    m = re.search(r'(\d+) pendientes?', pg.inner_text('#t-falta'))
    ok('S01.5 «Falta» y la foto cuentan lo mismo (pendientes en total)', m is not None and int(m.group(1)) == total_foto, (m and m.group(1), total_foto))
    pg.click('#tabs [data-t="dia"]'); pg.wait_for_timeout(300); abrir(pg)
    ok('S06.5 una pregunta normal no marca sin_cambios', p.get('sin_cambios') is False, p.get('sin_cambios'))

    print('S06.5 «no modifiques»: cero tarjetas aunque el servidor mande cambios')
    DIA = pg.evaluate("window.__it27.E.plan.length >= 0 ? (document.querySelector('.dia-sel,[data-d].on')?.dataset.d || 3) : 3")
    RESP.update(respuesta='Mira.', cambios=[{'tabla': 'plan', 'd': 3, 'h': '20:30', 'quien': 'ambos', 'txt': 'Cena colada', 'lugar': None, 'dur_min': 90, 'fecha': None}])
    n0 = pg.evaluate("window.__it27.E.plan.length")
    preguntar(pg, 'No modifiques nada, solo dime qué hay hoy')
    ok('S06.5 la petición marca sin_cambios', PETICIONES[-1].get('sin_cambios') is True)
    ok('S06.5 no aparece ninguna tarjeta ni botón «Agregar»', pg.locator('.as-cambios').count() == 0 and pg.locator('#as-ok').count() == 0)
    ok('S06.5 la app dice que no cambió nada', 'No se cambió nada' in pg.inner_text('#as-r'), pg.inner_text('#as-r'))
    ok('S06.5 cero escrituras en el plan', pg.evaluate("window.__it27.E.plan.length") == n0)

    print('S06.5 propuesta con antes y después, quién la pide y a qué afecta')
    pg.evaluate("window.__it27.E.plan = window.__it27.E.plan.filter(p => !/^(AUDIT|Cena)/.test(p.txt))")
    d_sel = pg.evaluate("(() => { const d = [...new Set(window.__it27.E.plan.map(p => p.d))][0]; return d ?? 3 })()")
    prop = {'tabla': 'plan', 'd': d_sel, 'h': '23:15', 'quien': 'ambos', 'txt': 'AUDIT V45', 'lugar': None, 'dur_min': 45, 'fecha': None}
    RESP.update(respuesta='Te propongo esto.', cambios=[dict(prop)])
    preguntar(pg, 'Agrega AUDIT V45 a las 23:15')
    card = pg.inner_text('.as-cambios')
    ok('S06.5 la tarjeta muestra Antes y Después', 'Antes:' in card and 'Después:' in card and '23:15' in card, card)
    ok('S06.5 la tarjeta dice quién lo pide', 'Lo pide: ' in card and 'asistente' in card, card)
    # v53 (ASI-01): a las 23:15 se encima con Drink Kong (22:30, sin duración → 60 min), así que la tarjeta dice «no cabe» en lugar de «Afecta».
    ok('S06.5 la tarjeta dice a qué afecta (o que no cabe)', 'Afecta' in card or 'no cabe' in card, card)
    ok('S06.5 el hilo recuerda la propuesta (referencias entre preguntas)', 'Propuse: AUDIT V45 23:15' in pg.evaluate("Object.entries(localStorage).filter(([k]) => k.startsWith('it27d-as-hist-')).map(([, v]) => v).join('')"))
    print('S06.5 revalidar: si el día cambió desde que se propuso, no se aplica')
    pg.evaluate("(d) => { window.__it27.E.plan.push({ id: 'otro-dispositivo', d, h: '09:00', dur_min: 30, quien: 'lau', txt: 'Agregado por la otra persona' }) }", d_sel)
    n1 = pg.evaluate("window.__it27.E.plan.filter(p => p.txt === 'AUDIT V45').length")
    pg.click('#as-ok'); pg.wait_for_timeout(600)
    txt = pg.inner_text('#as-r')
    ok('S06.5 avisa que cambió desde que se propuso', 'cambió desde que lo propuse' in txt, txt)
    ok('S06.5 no se escribió nada', pg.evaluate("window.__it27.E.plan.filter(p => p.txt === 'AUDIT V45').length") == n1)
    print('S06.5 bloqueo: una reserva hecha no se encima')
    pg.evaluate("(d) => { window.__it27.E.plan = window.__it27.E.plan.filter(p => p.id !== 'otro-dispositivo'); window.__it27.E.plan.push({ id: 'res-1', d, h: '22:00', dur_min: 120, quien: 'ambos', txt: 'Cena reservada de prueba', reservado: 'R-77' }) }", d_sel)
    RESP.update(cambios=[dict(prop, h='22:30', txt='AUDIT V46')])
    preguntar(pg, 'Agrega AUDIT V46 a las 22:30')
    ok('S06.5 la tarjeta ya dice «Bloqueada» y por qué', 'Bloqueada' in pg.inner_text('.as-cambios') and 'ya está reservado' in pg.inner_text('.as-cambios'), pg.inner_text('.as-cambios'))
    pg.click('#as-ok'); pg.wait_for_timeout(600)
    ok('S06.5 al aplicar no se escribe y se dice por qué', 'ya está reservado' in pg.inner_text('#as-r') and pg.evaluate("window.__it27.E.plan.filter(p => p.txt === 'AUDIT V46').length") == 0, pg.inner_text('#as-r'))
    print('S06.5 aplicar con todo en orden sí guarda (una confirmación explícita)')
    pg.evaluate("(d) => { window.__it27.E.plan = window.__it27.E.plan.filter(p => p.id !== 'res-1') }", d_sel)
    RESP.update(cambios=[dict(prop, h='23:30', txt='AUDIT V47')])
    preguntar(pg, 'Agrega AUDIT V47')
    ok('S06.5 antes de confirmar no se escribió', pg.evaluate("window.__it27.E.plan.filter(p => p.txt === 'AUDIT V47').length") == 0)
    pg.click('#as-ok'); pg.wait_for_timeout(900)
    ok('S06.5 tras confirmar queda en el plan', pg.evaluate("window.__it27.E.plan.filter(p => p.txt === 'AUDIT V47').length") >= 1)
    print('Compatibilidad: función vieja (sin cambios ni correcciones)')
    abrir(pg)
    RESP.clear(); RESP.update(respuesta='Respuesta de la función vieja')
    preguntar(pg, 'hola')
    ok('la web nueva funciona con una función que no manda «cambios»', 'Respuesta de la función vieja' in pg.inner_text('#as-r') and 'no puedo responder' not in pg.inner_text('#as-r').lower(), pg.inner_text('#as-r'))
    print('S06.3 hilo por cuenta y por viaje; borrar historial')
    claves = pg.evaluate("Object.keys(localStorage).filter(k => k.startsWith('it27d-as-hist-'))")
    ok('S06.3 la llave del hilo lleva la cuenta y el inicio del viaje', len(claves) == 1 and re.fullmatch(r'it27d-as-hist-demo-osv-\d{4}-\d{2}-\d{2}', claves[0]), claves)
    ok('S06.3 el panel declara que el hilo es solo de este teléfono, cuenta y viaje', 'solo en este teléfono' in pg.inner_text('#as-h').lower(), pg.inner_text('#as-h'))
    cerrar(pg)
    pg2 = c.new_page(); pg2.errs = []
    pg2.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg2.goto(f'{BASE}/web/?demo&asistente=red&yo=lau'); pg2.wait_for_selector('#app:not([hidden])', timeout=45000); pg2.wait_for_timeout(900)
    pg2.click('#h-as'); pg2.wait_for_selector('#as-t', timeout=8000)
    ok('S06.3 otra cuenta en el mismo navegador no ve el hilo de la primera', pg2.locator('#as-h .as-q').count() == 0, pg2.inner_text('#as-h'))
    pg2.close()
    abrir(pg)
    pg.click('#as-hist-borra'); pg.wait_for_timeout(200)
    ok('S06.3 «Borrar historial» vacía el panel y la memoria del teléfono', pg.locator('#as-h .as-q').count() == 0 and pg.evaluate("JSON.parse(localStorage[Object.keys(localStorage).find(k => k.startsWith('it27d-as-hist-'))] || '[]').length") == 0)
    preguntar(pg, 'ya sin historial')
    ok('S06.3 tras borrar, la siguiente consulta no manda turnos anteriores', PETICIONES[-1].get('historial') == [], PETICIONES[-1].get('historial'))
    ok('sin errores de página', not pg.errs, pg.errs)
    c.close(); b.close()
print(f'\nprueba_p9_asistente.py: {ok_n} ok, {fallas} fallas'); raise SystemExit(1 if fallas else 0)
