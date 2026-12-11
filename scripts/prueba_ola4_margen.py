# Ola 4 · «Margen» en el navegador (demo; Teo = osv, Mia = lau). Cajón plegado en el hilo del Día, estados A, B, C, D (estimado) y D (sin punto)
# en los dos idiomas y a 360 y 390 px, recorrido base → demora de A → demora de B → cierre, casos de interfaz 12 y 15, teclado y foco,
# puente de aviso (el botón existente de Reencuentro) y CERO escrituras durante todo el recorrido.
# Correr SOLO: BASE=http://localhost:8786 nice -n 15 python3 scripts/prueba_ola4_margen.py   (FOTOS=carpeta para las capturas)
import os, re, json
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8786')
FOTOS = os.environ.get('FOTOS', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'capturas_ola4_margen'))
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:400])
# Espía de escrituras: se instala ANTES de que cargue la app. Cuenta localStorage, sessionStorage, IndexedDB, caches y toda petición que no sea GET.
ESPIA = """
(() => {
  window.__esc = [];
  const reg = (t, k) => window.__esc.push({ t, k: String(k ?? '') });
  for (const [nom, S] of [['local', window.localStorage], ['session', window.sessionStorage]]) {
    const P = Object.getPrototypeOf(S);
    for (const f of ['setItem', 'removeItem', 'clear']) { const o = P[f]; if (P['__o_' + f]) continue; Object.defineProperty(P, '__o_' + f, { value: o });
      P[f] = function (k, v) { reg(f + ':' + (this === window.localStorage ? 'local' : 'session'), k); return o.apply(this, arguments); }; }
    break;
  }
  for (const f of ['put', 'add', 'delete', 'clear']) { const o = IDBObjectStore.prototype[f]; IDBObjectStore.prototype[f] = function () { reg('idb:' + f, this.name); return o.apply(this, arguments); }; }
  const fe = window.fetch; window.fetch = function (u, o) { reg('fetch:' + ((o && o.method) || (u && u.method) || 'GET'), (u && u.url) || u); return fe.apply(this, arguments); };
  const xo = XMLHttpRequest.prototype.open; XMLHttpRequest.prototype.open = function (m, u) { reg('xhr:' + m, u); return xo.apply(this, arguments); };
  if (navigator.sendBeacon) { const sb = navigator.sendBeacon.bind(navigator); navigator.sendBeacon = function (u) { reg('beacon', u); return sb.apply(null, arguments); }; }
  const co = window.caches && window.caches.open; if (co) { const cp = window.caches.open.bind(window.caches); window.caches.open = function () { reg('caches.open', ''); return cp.apply(null, arguments); }; }
})();
"""
def abrir(b, idioma='es', yo='', ancho=390, hoy=False):
    c = b.new_context(viewport={'width': ancho, 'height': 844}, service_workers='block', device_scale_factor=2)
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    c.add_init_script(ESPIA)
    pg = c.new_page(); pg.errs = []; pg.reqs = []
    if hoy: pg.clock.install(time='2032-05-06T10:00:00+02:00')  # el día 6 de la demo es «hoy»: así existe el bloque Reencuentro del ancla
    pg.on('pageerror', lambda e: pg.errs.append(str(e)[:200]))
    pg.on('request', lambda r: pg.reqs.append((r.method, r.url[:120])))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter|wa\.me|upload\.wikimedia).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo&asistente{yo}'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(1000)
    return c, pg
def js(pg, code, arg=None): return pg.evaluate(code, arg) if arg is not None else pg.evaluate(code)
def dia(pg, d): js(pg, "d => document.querySelector(`#dias [data-d=\"${d}\"]`).click()", d); pg.wait_for_timeout(350)
SIT = '.mg-sitio[data-mg-id="p9"]'
def abierto(pg): return js(pg, "s => !!document.querySelector(s + ' details.mg')?.open", SIT)
def abrir_cajon(pg):
    if not abierto(pg): pg.locator(SIT + ' summary').scroll_into_view_if_needed(); pg.click(SIT + ' summary'); pg.wait_for_timeout(200)
def cerrado_al_cargar(pg): return js(pg, "s => !!document.querySelector(s + ' details.mg') && !document.querySelector(s + ' details.mg').open", SIT)
def texto(pg, sel=None): return js(pg, "s => [...document.querySelectorAll(s + ' .mg-cuerpo p')].map(e => e.innerText.replace(/\\s+/g, ' ').trim()).join(' | ')", SIT)
def est(pg): return js(pg, "s => document.querySelector(s + ' .mg-salida')?.dataset.est || ''", SIT)
def foto(pg, nombre):
    os.makedirs(FOTOS, exist_ok=True); js(pg, "document.querySelectorAll('#tabs, nav').forEach(e => e.style.visibility = 'hidden')")
    pg.locator(SIT).screenshot(path=os.path.join(FOTOS, nombre + '.png')); js(pg, "document.querySelectorAll('#tabs, nav').forEach(e => e.style.visibility = '')")
def btn(pg, k, v): pg.click(f'{SIT} [data-mg="{k}"][data-v="{v}"]'); pg.wait_for_timeout(150)
def pulsados(pg): return js(pg, "s => [...document.querySelectorAll(s + ' [aria-pressed=true]')].filter(b => b.dataset.mg !== 'tol').map(b => b.dataset.mg + b.dataset.v)", SIT)
def activo(pg): return js(pg, "(() => { const a = document.activeElement; return a ? (a.tagName + '|' + (a.dataset.mg || '') + '|' + (a.dataset.v || '')) : '' })()")
def dia(pg, d): js(pg, "d => document.querySelector(`#dias [data-d=\"${d}\"]`).click()", d); pg.wait_for_timeout(350)
def sin_desborde(pg): return js(pg, "document.documentElement.scrollWidth <= window.innerWidth + 1")
def fixture(pg, cuerpo): js(pg, "c => { window.__fx = c; window.__it27.margenFixture = () => JSON.parse(JSON.stringify(window.__fx)); window.__it27.pintar(); }", cuerpo); pg.wait_for_timeout(300)
def escrituras(pg): return js(pg, "window.__esc.filter(e => !(e.t.endsWith(':session') && /^it27-dia-/.test(e.k)) && !/^(fetch|xhr):GET$/.test(e.t))")
def estado(pg): return js(pg, "(() => { const a = window.__it27; return JSON.stringify({ plan: a.E.plan, slots: a.E.slots, traslados: a.E.traslados, pend: (a.outbox() && a.outbox().pendientes ? a.outbox().pendientes() : null) }); })()")
def almacen(pg): return js(pg, "(async () => ({ local: JSON.stringify(Object.entries(localStorage).sort()), sess: JSON.stringify(Object.entries(sessionStorage).sort()), idb: JSON.stringify(((await indexedDB.databases?.()) || []).map(d => d.name).sort()) }))()")


D = 6
def ctx(listo, tramo, enc, otro_h='20:30', otro_extra=None):
    otra = {'id': 'lau', 'nombre': 'Mia', 'modo': 'continuo', 'llegada': {'d': D, 'h': otro_h}, 'fuente': 'plan', 'supuesto': {'fuente': 'plan'}}
    otra.update(otro_extra or {})
    e = {'id': 'p10', 'h': {'d': D, 'h': '20:30'}, 'nombre': 'la cena', 'tipo': 'reserva_comida', 'tolerancia': 10, 'tolerancia_fuente': 'omision', 'anticipacion': 0}; e.update(enc)
    return {'ciudad': 'Roma', 'actores': [{'id': 'osv', 'nombre': 'Teo', 'modo': 'continuo', 'listo': {'d': D, 'h': listo}, 'tramo': tramo}, otra], 'encuentro': e, 'reserva': None, 'ruta_url': 'https://www.google.com/maps/dir/?api=1&origin=41.8,12.4&destination=41.9,12.5&travelmode=walking'}
T17 = {'min': 17, 'fuente': 'dado', 'modo': 'walking'}
ANCLA_DURA = {'h': {'d': D, 'h': '15:00'}, 'nombre': 'el vuelo', 'tipo': 'ancla_dura', 'tolerancia': 0, 'anticipacion': 15}
ESTADOS = {
    'A': (ctx('19:45', T17, {}), 'Llegas bien a «la cena» (20:30)', 'You get to «la cena» (20:30) fine'),
    'B': (ctx('20:15', T17, {}), 'Llegas justo a «la cena» (20:30)', 'You get to «la cena» (20:30) just in time'),
    'C': (ctx('14:50', {'min': 5, 'fuente': 'dado'}, ANCLA_DURA, '15:00'), 'No alcanzas «el vuelo» (15:00)', 'You do not reach «el vuelo» (15:00)'),
    'D': (ctx('19:55', {'min': 10, 'fuente': 'estimado', 'km': 0.8, 'modo': 'walking'}, {}), 'según un estimado en línea recta', 'going by a straight-line estimate'),
    'DD': (ctx('19:55', {'fuente': 'desconocido'}, {}), 'No puedo calcularlo: falta el punto en el mapa', "I can't work it out: the map point is missing"),
}
PROHIBIDAS = re.compile(r'permiso|decisión solo|árbitro|permission|referee', re.I)

with sync_playwright() as pw:
    b = pw.chromium.launch()

    print('Datos reales de la demo (Teo): ancla = la siguiente actividad de los dos; traslado estimado en línea recta')
    c, pg = abrir(b); dia(pg, D)
    ok('el cajón está en el hilo, en MI actividad, y cerrado al cargar', cerrado_al_cargar(pg) and not js(pg, "!!document.querySelector('#hoja:not([hidden]) .hj-panel')"))
    ok('no hay cajón en la actividad de Mia ni en una actividad de los dos', not js(pg, "!!document.querySelector('.mg-sitio[data-mg-id=\"p8\"], .mg-sitio[data-mg-id=\"p7\"]')"))
    ok('el disparador es el enlace «¿Y si me tardo más?»', js(pg, "s => document.querySelector(s + ' summary').innerText.trim()", SIT) == '¿Y si me tardo más?')
    abrir_cajon(pg); t = texto(pg)
    ok('con el traslado en línea recta: dice que es poco confiable, los km y el ancla', est(pg) == 'D' and 'Hora estimada poco confiable (unos' in t and 'en línea recta' in t and 'Café en Piazza Navona' in t and '16:30' in t, t)
    ok('da un rango de llegada, no una hora exacta', re.search(r'Llegarías entre las \d\d:\d\d y las \d\d:\d\d', t) is not None, t)
    ok('enlace «Ver ruta en Google Maps» con origen y destino por coordenadas', js(pg, "s => { const a = document.querySelector(s + ' .mg-ruta a'); return a ? a.href : ''; }", SIT).startswith('https://www.google.com/maps/dir/?api=1&origin=41.8676,12.4778&destination=41.8992,12.4731'), js(pg, "s => document.querySelector(s + ' .mg-ruta a')?.href", SIT))
    ok('el supuesto de la otra persona se muestra siempre', 'Suponiendo que Mia llega a las 16:30, según el plan' in t, t)
    ok('línea de opciones: +10, +20, +30 min aquí y Salir ahora', js(pg, "s => [...document.querySelectorAll(s + ' .mg-opciones button')].map(b => b.innerText.trim())", SIT) == ['+10 min aquí', '+20 min aquí', '+30 min aquí', 'Salir ahora'])
    ok('sin supuestos por omisión en el estado D, ni permiso ni árbitro', 'aguanta' not in t and not PROHIBIDAS.search(t), t)
    foto(pg, 'D_real_es_390')
    # otra persona mueve el ancla con el cajón abierto (camino real: cambio + repintado)
    js(pg, "(() => { const a = window.__it27; a.cambio({ table: 'plan', eventType: 'UPDATE', new: { ...a.E.plan.find(p => p.id === 'p10'), h: '16:45' } }); })()"); pg.wait_for_timeout(400)
    t = texto(pg)
    ok('12 (real) el cajón abierto se recalcula con la hora vigente y avisa', '16:45' in t and '16:30' not in t and 'El plan cambió' in t, t)
    c.close()

    print('Estados A, B, C, D y D sin punto: dos idiomas × 360 y 390 px (con el espía de escrituras activo)')
    for ancho in (360, 390):
        for idi in ('es', 'en'):
            c, pg = abrir(b, idioma=idi, ancho=ancho, hoy=True); dia(pg, D)
            for clave, (cx, tes, ten) in ESTADOS.items():
                fixture(pg, cx)
                ok(f'{clave}/{idi}/{ancho}: cerrado al cargar el cambio', cerrado_al_cargar(pg))
                abrir_cajon(pg); t = texto(pg)
                ok(f'{clave}/{idi}/{ancho}: estado y texto del veredicto', est(pg) == clave and (tes if idi == 'es' else ten) in t, (est(pg), t))
                ok(f'{clave}/{idi}/{ancho}: sin permiso ni árbitro, sin desborde horizontal, con la otra persona supuesta', not PROHIBIDAS.search(t) and sin_desborde(pg) and ('Mia' in t), t)
                if ancho == 390 and idi == 'es': foto(pg, f'{clave}_es_390')
                if ancho == 360 and idi == 'en': foto(pg, f'{clave}_en_360')
                tiene_sup = js(pg, "s => !!document.querySelector(s + ' .mg-sup')", SIT); tiene_pte = js(pg, "s => !!document.querySelector(s + ' .mg-puente')", SIT)
                if clave == 'A': ok(f'A/{idi}/{ancho}: no menciona supuestos por omisión ni trae botones de aviso', not tiene_sup and not tiene_pte and 'aguanta' not in t and 'holds' not in t, t)
                if clave in ('B', 'C'): ok(f'{clave}/{idi}/{ancho}: muestra el supuesto del que depende y los botones de aviso', tiene_sup and tiene_pte, t)
                pg.click(SIT + ' summary'); pg.wait_for_timeout(100)
            c.close()

    print('Recorrido: base → demora de A → demora de B → cierre, y lo que depende de cada estado (es, 390, hoy)')
    c, pg = abrir(b, hoy=True); dia(pg, D)
    fixture(pg, ESTADOS['B'][0]); antes_estado, antes_alm = estado(pg), almacen(pg); js(pg, "window.__esc.length = 0"); n_req0 = len(pg.reqs)
    ok('cerrado por omisión', cerrado_al_cargar(pg)); abrir_cajon(pg)
    ok('B: dice «Con el supuesto de que la reserva aguanta 10 min» y +2 min', 'Con el supuesto de que la reserva aguanta 10 min' in texto(pg) and '(+2 min)' in texto(pg) and 'Saliendo a las 20:15 llegas a las 20:32' in texto(pg), texto(pg))
    ok('B: no escribe lo que haría la otra persona', not re.search(r'esperar|esperaría', texto(pg), re.I))
    ok('B: el botón de aviso resaltado es el menor que cubre el retraso (+5 para 2 min)', js(pg, "s => [...document.querySelectorAll(s + ' .mg-avisos button.sug')].map(b => b.dataset.v)", SIT) == ['5'])
    btn(pg, 'tol', 0); ok('el viajero cambia la tolerancia a 0 en la simulación y pasa a C', est(pg) == 'C' and '(cambio tuyo)' in texto(pg), texto(pg))
    btn(pg, 'tol', 10); ok('y la vuelve a 10: B otra vez', est(pg) == 'B')
    btn(pg, 'opt', 10); tA = texto(pg)
    ok('demora de A (+10 min aquí): sale 20:25, llega 20:42 (+12): fuera de la tolerancia y ya es C', est(pg) == 'C' and 'Si te quedas 10 min más, llegas a las 20:42' in tA and pulsados(pg) == ['opt10'], (est(pg), tA, pulsados(pg)))
    ok('C con el supuesto: aguanta 10 min y «Mueve el encuentro: conviene avisarle»', 'Con el supuesto de que la reserva aguanta 10 min' in tA and 'Mueve el encuentro: conviene avisarle' in tA, tA)
    ok('C: retraso 12 min → resaltado +15', js(pg, "s => [...document.querySelectorAll(s + ' .mg-avisos button.sug')].map(b => b.dataset.v)", SIT) == ['15'])
    foto(pg, 'recorrido_1_demora_A')
    btn(pg, 'opt', 10); btn(pg, 'otro', 15); tB = texto(pg)
    ok('demora de B (Mia avisó +15): recalcula al instante y lo dice; la de A se quitó', 'Suponiendo que Mia llega a las 20:45, según el plan y el +15 que estás probando' in tB and pulsados(pg) == ['otro15'], (tB, pulsados(pg)))
    foto(pg, 'recorrido_2_demora_B')
    btn(pg, 'otro', 15); ok('tocar otra vez deshace: vuelve a la base', 'Llegas justo' in texto(pg) and pulsados(pg) == [])
    btn(pg, 'opt', 20); btn(pg, 'aviso', 5); pg.wait_for_timeout(300)
    ok('puente: el botón +5 del cajón abre el aviso EXISTENTE de Reencuentro (propone, no envía)', js(pg, "!!document.querySelector('.re-caja .re-confirma')"), js(pg, "document.querySelector('.re-caja')?.innerText"))
    js(pg, "document.querySelector('.re-caja [data-re=\"no\"]')?.click()")
    pg.click(SIT + ' summary'); pg.wait_for_timeout(200)
    ok('cierre: el cajón se pliega con el foco en el enlace', not abierto(pg) and activo(pg).startswith('SUMMARY'), activo(pg))
    foto(pg, 'recorrido_3_cierre')
    abrir_cajon(pg)
    ok('al reabrir: sin demora ni ajuste', pulsados(pg) == [] and est(pg) == 'B')

    print('Teclado y foco')
    pg.focus(SIT + ' summary'); pg.keyboard.press('Enter'); pg.wait_for_timeout(150)
    ok('Enter en el enlace pliega y Enter lo abre', not abierto(pg)); pg.keyboard.press('Enter'); pg.wait_for_timeout(150); ok('(abre otra vez)', abierto(pg))
    pg.keyboard.press('Tab'); ok('Tab llega a «+10 min aquí»', activo(pg) == 'BUTTON|opt|10', activo(pg))
    pg.keyboard.press('Space'); pg.wait_for_timeout(150)
    ok('Espacio simula y el foco no se pierde al repintar', pulsados(pg) == ['opt10'] and activo(pg) == 'BUTTON|opt|10', (pulsados(pg), activo(pg)))
    js(pg, "window.__it27.pintar()"); pg.wait_for_timeout(300)
    ok('un repintado del hilo devuelve el foco al mismo botón y conserva la simulación', activo(pg) == 'BUTTON|opt|10' and pulsados(pg) == ['opt10'], (activo(pg), pulsados(pg)))
    ok('la salida es una región aria-live', js(pg, "s => document.querySelector(s + ' .mg-salida').getAttribute('aria-live')", SIT) == 'polite')
    pg.keyboard.press('Tab'); pg.keyboard.press('Tab'); pg.keyboard.press('Tab'); ok('Tab llega a «Salir ahora»', activo(pg) == 'BUTTON|opt|ahora', activo(pg))

    print('12 · otra persona modifica el compromiso con el cajón abierto (fixture)')
    js(pg, "(() => { window.__fx.encuentro.h = { d: 6, h: '20:20' }; window.__it27.pintar(); })()"); pg.wait_for_timeout(300)
    ok('12 se invalida y se recalcula con la versión vigente y lo avisa', 'El plan cambió' in texto(pg) and '(20:20)' in texto(pg), texto(pg))
    btn(pg, 'opt', 20); ok('el aviso se va con la siguiente acción', 'El plan cambió' not in texto(pg))
    js(pg, "(() => { window.__fx.encuentro.h = { d: 6, h: '20:30' }; window.__it27.pintar(); })()"); pg.wait_for_timeout(250)

    print('Cero escrituras durante todo el recorrido')
    esc_ = escrituras(pg); despues = almacen(pg)
    ok('0 escrituras: ni localStorage, ni IndexedDB, ni caches, ni peticiones que no sean lectura', esc_ == [], esc_)
    ok('almacenamiento local idéntico y sin bases nuevas', despues['local'] == antes_alm['local'] and despues['idb'] == antes_alm['idb'], (antes_alm['local'][:200], despues['local'][:200]))
    ok('ninguna petición que no sea de lectura (GET) en todo el recorrido', [r for r in pg.reqs[n_req0:] if r[0] != 'GET'] == [], pg.reqs[n_req0:])
    ok('el plan del Día, las comidas, los traslados y la cola de envío no cambiaron', estado(pg) == antes_estado)
    ok('sin errores de JavaScript', pg.errs == [], pg.errs)
    js(pg, "localStorage.setItem('control-espia', '1'); localStorage.removeItem('control-espia')")
    ok('control: el espía sí detecta una escritura de verdad', any(e['k'] == 'control-espia' for e in escrituras(pg)))
    c.close()

    print('15 · repetir, cancelar, recargar y volver offline')
    c, pg = abrir(b, hoy=True); dia(pg, D); fixture(pg, ESTADOS['B'][0])
    base_plan = estado(pg); js(pg, "window.__esc.length = 0")
    for _ in range(3):
        abrir_cajon(pg); btn(pg, 'opt', 10); btn(pg, 'opt', 10); btn(pg, 'otro', 15); btn(pg, 'opt', 'ahora')  # repetir
        pg.click(SIT + ' summary'); pg.wait_for_timeout(100)  # cancelar a media simulación (plegar)
    ok('15 repetir y cancelar: el plan no cambia y nada se escribe', estado(pg) == base_plan and escrituras(pg) == [], escrituras(pg))
    pg.reload(); pg.wait_for_selector('#app:not([hidden])'); pg.wait_for_timeout(900); dia(pg, D)
    ok('15 recargar: el plan es el original y el cajón vuelve cerrado y sin simulación', estado(pg) == base_plan and cerrado_al_cargar(pg))
    fixture(pg, ESTADOS['B'][0]); js(pg, 'window.__esc.length = 0'); abrir_cajon(pg)
    ok('15 recargar: sin demora ni ajuste guardados', pulsados(pg) == [])
    c.set_offline(True); btn(pg, 'opt', 20); to = texto(pg)
    ok('15 offline: el cálculo sigue funcionando sin red', est(pg) == 'C' and 'Si te quedas 20 min más' in to, to)
    ok('15 offline: el plan no cambió y no se escribió nada', estado(pg) == base_plan and escrituras(pg) == [], escrituras(pg))
    c.set_offline(False); c.close()
    b.close()
print(f'\n{ok_n} bien, {fallas} mal'); raise SystemExit(1 if fallas else 0)
