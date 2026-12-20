# R9 · p_trip_stays (Playwright, demo). P05.1: las siete tarjetas de Trip dicen su estado real, leído de la función dueña, con el viaje vacío, parcial y completo;
# C04.3: distancia en línea recta a la estación, pago ligado al hotel, alternativas por base sin reservar; C04.2: total, impuestos y cancelación solo si la fuente los trae.
# Correr: BASE=http://localhost:8816 nice -n 15 python3 scripts/prueba_p9_trip_stays.py
import os, re, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8816'); fallas = []; hechas = 0
def ok(n, c, extra=''):
    global hechas; hechas += 1
    print(('  ok ' if c else '  FALLA ') + n + ('' if c else f'   {extra}'))
    if not c: fallas.append(n)
def abrir(b, idioma='en', ancho=390, alto=844):
    c = b.new_context(timezone_id='America/Toronto', viewport={'width': ancho, 'height': alto}, service_workers='block')
    c.add_init_script(f"localStorage['it27-bienvenida-osv']='1'; localStorage['it27-idioma']='{idioma}'")
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo'); pg.wait_for_timeout(1600)
    return c, pg, errs
def tab(pg, t): pg.click(f'#tabs [data-t={t}]'); pg.wait_for_timeout(350)
def portada(pg):
    tab(pg, 'mas')
    if pg.locator('#t-mas [data-volver]').count(): pg.click('#t-mas [data-volver]'); pg.wait_for_timeout(250)
    pg.evaluate("__it27.pintar()"); pg.wait_for_timeout(350)
def sub(pg, s):
    portada(pg); pg.evaluate(f"document.querySelector('#t-mas [data-sub={s}]').click()"); pg.wait_for_timeout(450)
def estado(pg, **k):
    pg.evaluate("""(k) => { const E = __it27.E; for (const t of ['hoteles', 'traslados', 'plan', 'acuerdos', 'pagos', 'lugares']) if (k[t]) E[t].splice(0, E[t].length, ...k[t]); __it27.pintar(); }""", k); pg.wait_for_timeout(300)
def tarjetas(pg):
    portada(pg)
    return pg.evaluate("""() => Object.fromEntries([...document.querySelectorAll('#t-mas [data-sub]')].map(b => [b.dataset.sub, { v: b.querySelector('.vj-v')?.textContent ?? null, t: b.innerText }]))""")
# lo que dicen las funciones dueñas, leído en la página
ESPERADO = """async () => {
  const R = await import('/web/reservas_logica.js'), G = await import('/web/reglas.js');
  const c = __it27.coberturaActual(), res = __it27.reservasViaje().filter(p => !G.esPrueba(p)), ac = G.acuerdosAvance(__it27.E.acuerdos);
  return { noches: c.nochesTotal, nochesOk: c.nochesCubiertas, bases: c.bases.length, basesOk: c.basesCompletas, tras: c.tramosTotal, trasOk: c.tramosResueltos, res: res.length, resOk: res.filter(R.reservaVigente).length, ac: ac.total, acAmbos: ac.ambos };
}"""
def revisa(pg, nombre, idioma):
    e = pg.evaluate(ESPERADO); t = tarjetas(pg); de = 'of' if idioma == 'en' else 'de'
    ok(f'P05.1 {nombre} Stays: {e["nochesOk"]} {de} {e["noches"]} noches y {e["basesOk"]} {de} {e["bases"]} bases, como coberturaViaje', t['stays']['v'] == f'{e["nochesOk"]} {de} {e["noches"]}' and f'{e["basesOk"]} {de} {e["bases"]}' in t['stays']['t'], (e, t['stays']))
    ok(f'P05.1 {nombre} Transport: {e["trasOk"]} {de} {e["tras"]} resueltos, como coberturaViaje', t['transport']['v'] == f'{e["trasOk"]} {de} {e["tras"]}', (e, t['transport']))
    ok(f'P05.1 {nombre} Reservations: {e["resOk"]} {de} {e["res"]}, con requisitos() y reservaVigente, sin filas de prueba', (t['reservas']['v'] == f'{e["resOk"]} {de} {e["res"]}') if e['res'] else (t['reservas']['v'] == '0'), (e, t['reservas']))
    ok(f'P05.1 {nombre} Together: {e["acAmbos"]} {de} {e["ac"]} por los dos, como acuerdosAvance', (f'{e["acAmbos"]} {de} {e["ac"]}' in t['juntos']['t']) if e['ac'] else ('0' in t['juntos']['v']), (e, t['juntos']))
    return e, t
HOT = lambda i, ciudad, d, h, **k: dict(id=f'p9h{i}', ciudad=ciudad, nombre=f'Hotel P9 {i}', desde=d, hasta=h, **k)
REQ = lambda i, d, **k: dict(id=f'p9r{i}', d=d, h='10:00', txt=f'Entrada P9 {i}', boleto_obligatorio=True, **k)
def sin_desborde(pg):
    return pg.evaluate("""() => document.documentElement.scrollWidth <= innerWidth + 1 && [...document.querySelectorAll('#t-mas .vj-tarjeta, #t-mas .vj-fila, #t-mas .hall')].every(n => n.scrollWidth <= n.clientWidth + 1)""")
with sync_playwright() as p:
    b = p.chromium.launch()
    for idioma in ('en', 'es'):
        c, pg, errs = abrir(b, idioma)
        de = 'of' if idioma == 'en' else 'de'
        # --- viaje vacío
        estado(pg, hoteles=[], traslados=[], plan=[], acuerdos=[], pagos=[])
        e, t = revisa(pg, f'[{idioma}] vacío', idioma)
        ok(f'P05.1 [{idioma}] vacío: Stays dice 0 {de} 15 y Transport 0 de sus tramos', t['stays']['v'] == f'0 {de} 15' and e['trasOk'] == 0 and e['tras'] > 0, t)
        ok(f'P05.1 [{idioma}] vacío: Reservations y Together lo dicen en palabras, sin denominador inventado', ('no activity needs a ticket' in t['reservas']['t'] or 'ninguna actividad pide entrada' in t['reservas']['t']) and ('no agreements yet' in t['juntos']['t'] or 'todavía sin acuerdos' in t['juntos']['t']), t)
        ok(f'P05.1 [{idioma}] vacío: Getting around dice que es de consulta y no inventa un contador', ('reference' in t['moverse']['t'] or 'de consulta' in t['moverse']['t']) and not re.search(r'\d+ (of|de) \d+', t['moverse']['t']), t['moverse'])
        ok(f'P05.1 [{idioma}] vacío: Travel documents dice que no hay reservas ni archivos', ('No bookings yet' in t['docs']['t'] or 'Todavía no hay reservas' in t['docs']['t']), t['docs'])
        ok(f'P05.1 [{idioma}] vacío: Trip activity dice (sin servidor) que el historial no está disponible aquí', ('not available here' in t['actividad']['t'] or 'no está disponible' in t['actividad']['t']), t['actividad'])
        ok(f'P05.1 [{idioma}] las siete tarjetas siguen y cada una abre su sección', pg.locator('#t-mas [data-sub]').count() == 7 and pg.evaluate("[...document.querySelectorAll('#t-mas [data-sub]')].map(b => b.dataset.sub).join()") == 'stays,transport,reservas,juntos,moverse,docs,actividad')
        # --- parcial: un hotel de 2 noches, un traslado registrado SIN boleto, una entrada reservada y otra no, un hotel de prueba que no debe contar
        c0 = pg.evaluate("__it27.coberturaActual().tramos.map(x => ({ d: x.d, de: x.de, a: x.a }))")
        tr0 = [dict(id='p9t0', d=c0[0]['d'], de=c0[0]['de'], a=c0[0]['a'])] if c0 else []
        estado(pg, hoteles=[HOT(1, 'Roma', 3, 5, confirmacion='ABC123'), HOT(8, 'Venecia', 13, 18, origen='prueba')], traslados=tr0, plan=[REQ(1, 4, reservado='CONF-1'), REQ(2, 5), REQ(9, 6, origen='prueba')],
               acuerdos=[dict(id='p9a1', texto='Uno', osv=True, lau=True), dict(id='p9a2', texto='Dos', osv=True, lau=False)])
        e, t = revisa(pg, f'[{idioma}] parcial', idioma)
        ok(f'P05.1 [{idioma}] parcial: «registrado no es listo»: el traslado sin boleto no cuenta como resuelto', e['tras'] > 0 and e['trasOk'] == 0 and t['transport']['v'] == f'0 {de} {e["tras"]}', (e, t['transport']))
        ok(f'P05.1 [{idioma}] parcial: Stays 2 {de} 15; el hotel de prueba no suma', t['stays']['v'] == f'2 {de} 15', t['stays'])
        ok(f'P05.1 [{idioma}] parcial: Reservations 1 {de} 2; la entrada de prueba queda fuera', t['reservas']['v'] == f'1 {de} 2', t['reservas'])
        ok(f'P05.1 [{idioma}] parcial: Together 1 {de} 2 por los dos', f'1 {de} 2' in t['juntos']['t'], t['juntos'])
        ok(f'P05.1 [{idioma}] lo pendiente enlaza a To do (un solo enlace, sin repetir la lista)', pg.locator('#t-mas .vj-tareas [data-ir-tab=falta]').count() == 1)
        # --- documentos: la reserva de la entrada tiene código; el hotel, código; el traslado, boleto. Se guarda un archivo del traslado.
        estado(pg, traslados=[dict(id='p9t0', d=c0[0]['d'], de=c0[0]['de'], a=c0[0]['a'], boleto='XYZ9'), dict(id='p9tq', d=c0[0]['d'], de=c0[0]['de'], a=c0[0]['a'], boleto='QA', origen='prueba')])
        t = tarjetas(pg)
        ok(f'P05.1 [{idioma}] documentos: 0 archivos y 3 reservas sin archivo (hotel, traslado y la entrada reservada; la entrada sin reservar y lo de prueba no cuentan: H1)', re.search(r'0 (saved|guardados)', t['docs']['t']) and re.search(r'3 (bookings|reservas) (without|sin)', t['docs']['t']), t['docs'])
        pg.evaluate("__it27.boletoDemo('p9t0', 'Boleto P9')"); pg.wait_for_timeout(400)
        t = tarjetas(pg); pg.wait_for_timeout(500); t = tarjetas(pg)
        ok(f'P05.1 [{idioma}] documentos: tras guardar un archivo, 1 guardado en este teléfono y 2 reservas sin archivo', re.search(r'1 (saved|guardado)', t['docs']['t']) and re.search(r'2 (bookings|reservas) (without|sin)', t['docs']['t']), t['docs'])
        # --- actividad: último cambio, sin leer y error
        pg.evaluate("__it27.hub.ult = { t: new Date(Date.now() - 2 * 3600e3).toISOString() }"); t = tarjetas(pg)
        ok(f'P05.1 [{idioma}] actividad: «último cambio: hace 2 h»', ('Last change: 2 h ago' in t['actividad']['t']) if idioma == 'en' else ('Último cambio: hace 2 h' in t['actividad']['t']), t['actividad'])
        pg.evaluate("__it27.hub.ult = 'ninguno'"); t = tarjetas(pg)
        ok(f'P05.1 [{idioma}] actividad: historial vacío dicho en palabras', 'No changes yet' in t['actividad']['t'] or 'Todavía no hay cambios' in t['actividad']['t'], t['actividad'])
        pg.evaluate("__it27.hub.ult = 'error'"); t = tarjetas(pg)
        ok(f'P05.1 [{idioma}] actividad: sin señal se dice que no se puede leer', 'without signal' in t['actividad']['t'] or 'Sin señal' in t['actividad']['t'], t['actividad'])
        pg.evaluate("__it27.hub.ult = null")
        # --- completo: hoteles en todas las bases, todos los tramos con boleto, todas las entradas reservadas, todos los acuerdos aceptados
        estado(pg, hoteles=[]); sub(pg, 'stays'); rangos = []
        for i in range(pg.locator('.base-fila').count()):
            f = pg.locator('.base-fila').nth(i); d = int(f.locator('[data-a=hotel]').get_attribute('data-d')); n = int(re.search(r'(?:of|de) (\d+)', f.inner_text()).group(1)); rangos.append((f.get_attribute('data-base'), d, d + n))
        tramos = pg.evaluate("__it27.coberturaActual().tramos.map(x => ({ d: x.d, de: x.de, a: x.a }))")
        estado(pg, hoteles=[HOT(i, ci, d, h) for i, (ci, d, h) in enumerate(rangos)], traslados=[dict(id=f'p9c{i}', d=x['d'], de=x['de'], a=x['a'], boleto='OK') for i, x in enumerate(tramos)],
               plan=[REQ(1, 4, reservado='CONF-1'), REQ(2, 5, reservado='CONF-2')], acuerdos=[dict(id='p9a1', texto='Uno', osv=True, lau=True)])
        e, t = revisa(pg, f'[{idioma}] completo', idioma)
        ok(f'P05.1 [{idioma}] completo: 15 {de} 15, traslados todos resueltos, entradas 2 {de} 2, acuerdos 1 {de} 1', t['stays']['v'] == f'15 {de} 15' and e['trasOk'] == e['tras'] and t['reservas']['v'] == f'2 {de} 2' and f'1 {de} 1' in t['juntos']['t'], (e, t))
        ok(f'P05.1 [{idioma}] completo: las tarjetas completas se marcan', pg.locator('#t-mas .vj-tarjeta.completo').count() >= 3)
        for ancho in (390, 360):
            pg.set_viewport_size({'width': ancho, 'height': 844}); portada(pg)
            ok(f'P05.1 [{idioma}] {ancho} px: la portada sin desbordes', sin_desborde(pg))
        pg.set_viewport_size({'width': 390, 'height': 844})
        ok(f'[{idioma}] sin errores de página', not errs, errs)
        c.close()
    # ------------- Stays (inglés)
    c, pg, errs = abrir(b, 'en')
    pg.wait_for_timeout(500)
    # C04.3 estación: hotel de Florencia con coordenadas junto a Santa Maria Novella; otro sin coordenadas
    estado(pg, hoteles=[HOT(2, 'Florencia', 7, 11, lat=43.7765, lng=11.2480), HOT(3, 'Siena', 11, 13)], traslados=[], plan=[], pagos=[], lugares=[])
    sub(pg, 'stays'); t = pg.inner_text('#t-mas')
    esp = pg.evaluate("""async () => { const T = await import('/web/trip_hub.js'), j = await (await fetch('/datos/estaciones.json')).json(); const e = T.estacionDeHotel({ ciudad: 'Florencia', desde: 7, hasta: 11 }, j.estaciones, []); return { n: e.nombre, d: T.textoDistancia(T.distanciaHotelEstacion({ lat: 43.7765, lng: 11.2480 }, e), true) }; }""")
    ok('C04.3 con coordenadas del hotel: «en línea recta» de la estación, con la distancia que da la función', f'{esp["d"]} in a straight line from {esp["n"]} (not walking time)' in t and esp['n'] == 'Firenze Santa Maria Novella', (esp, t))
    ok('C04.3 el hotel sin coordenadas no muestra distancia a la estación (no se inventa)', pg.locator('.hall:has-text("Hotel P9 3")').inner_text().count('straight line') == 0)
    ok('C04.3 sin tiempo de camino ni llamada a rutas: no hay «min» a pie en la distancia', 'min walk' not in t and 'walking time)' in t)
    # traslado de llegada que nombra la estación alterna
    estado(pg, hoteles=[HOT(4, 'Roma', 3, 7, lat=41.9100, lng=12.5300)], traslados=[dict(id='p9ta', d=3, de='Florencia', a='Roma', estacion_llega='Roma Tiburtina')])
    sub(pg, 'stays'); t = pg.inner_text('#t-mas')
    ok('C04.3 el traslado que llega a Tiburtina hace que se mida contra Tiburtina', 'from Roma Tiburtina' in t and 'from Roma Termini' not in t, t)
    estado(pg, traslados=[]); sub(pg, 'stays')
    ok('C04.3 sin traslado se mide contra la principal (Termini)', 'from Roma Termini' in pg.inner_text('#t-mas'))
    # C04.3 pago ligado
    pago = lambda i, monto, **k: dict(id=f'p9pg{i}', fecha='2032-05-02T10:00:00Z', monto=monto, moneda='EUR', monto_eur=monto, fuente='manual', pagado_por='osv', reparto='mitad', **k)
    estado(pg, hoteles=[HOT(5, 'Florencia', 7, 11, costo_eur=300), dict(id='p9h6', ciudad='Roma', nombre='Hotel Locarno', desde=3, hasta=7, costo_eur=600), HOT(7, 'Siena', 11, 13, costo_eur=200)],
           pagos=[pago(1, 100, comercio='Booking', bruto={'hotel_id': 'p9h5'}), pago(2, 150, comercio='Hotel Locarno Roma'), pago(3, 200, comercio='Booking', bruto={'hotel_id': 'p9h7'})])
    sub(pg, 'stays')
    f5, f6, f7 = [pg.locator(f'.hall:has-text("{n}")').filter(has_not=pg.locator('.base-fila')).first.inner_text() for n in ('Hotel P9 5', 'Hotel Locarno', 'Hotel P9 7')]
    ok('C04.3 pago ligado por id: «partly paid, €100 of €300», sin rótulo de coincidencia', 'partly paid, €100 of €300' in f5 and 'matched by' not in f5, f5)
    ok('C04.3 pago ligado por id que cubre el total: «paid, €200»', 'paid, €200' in f7 and 'partly' not in f7, f7)
    # v53 (FIN-03, ENTREGA_V53_DINERO): ya no hay respaldo por nombre ni importe; un pago sin liga no se atribuye al hotel (ni «paid» ni «matched by»)
    ok('C04.3 pago sin liga (solo nombre y importe parecidos): el hotel NO lo cuenta, ni lo rotula «matched by»', 'Hotel Locarno' in f6 and 'paid' not in f6 and 'matched by' not in f6, f6)
    # alternativas
    estado(pg, hoteles=[], pagos=[], lugares=[dict(id='p9alt1', tipo='hotel', nombre='Alt Uno', ciudad='Florencia'), dict(id='p9alt2', tipo='hotel', nombre='Alt Dos', ciudad='Florencia')])
    sub(pg, 'stays'); fl = pg.locator('.base-fila[data-base=Florencia]'); txt_f = fl.inner_text()
    ok('Q09/C04.3 las alternativas de una base se ven como alternativas sin reservar', 'Saved as alternatives, not booked (2): Alt Uno, Alt Dos' in txt_f, txt_f)
    ok('Q09/C04.3 registrar alternativas no marca la base como reservada ni suma noches', fl.get_attribute('data-estado') == 'sin_hotel' and pg.evaluate("__it27.coberturaActual().nochesCubiertas") == 0 and pg.locator('.hall:not(.base-fila):has-text("Alt Uno")').count() == 0)
    ok('Q09 una base sin alternativas no muestra la línea', pg.locator('.base-fila[data-base=Venecia] .base-alt').count() == 0)
    # registrar un pago desde el hotel lo liga por id
    estado(pg, hoteles=[HOT(5, 'Florencia', 7, 11, costo_eur=300)], pagos=[], lugares=[])
    sub(pg, 'stays'); pg.click('[data-hot-pago=p9h5]'); pg.wait_for_timeout(500)
    ok('C04.3 «Registrar pago» abre el formulario con el nombre del hotel', pg.locator('#dlg-f [name=comercio]').input_value() == 'Hotel P9 5')
    pg.fill('#dlg-f [name=monto]', '77'); pg.click('#dlg-f button[value=si]'); pg.wait_for_timeout(1500)
    lig = pg.evaluate("__it27.E.pagos.filter(p => +p.monto === 77).map(p => p.bruto?.hotel_id ?? null)")
    ok('C04.3 el pago guardado desde el hotel lleva bruto.hotel_id', lig == ['p9h5'], lig)
    sub(pg, 'stays')
    ok('C04.3 y Stays lo ve ligado por id: pagado en parte, 77 de 300', 'partly paid, €77 of €300' in pg.locator('.hall:has-text("Hotel P9 5")').filter(has_not=pg.locator('.base-fila')).first.inner_text())
    # C04.2: total, impuestos y cancelación solo si la fuente los trae
    sub(pg, 'stays'); pg.locator('.base-fila [data-a=hotel]').first.click(); pg.wait_for_timeout(500)
    pg.evaluate("""() => { __it27.hotelesFixture = async () => ({ sandbox: false, hoteles: [
      { nombre: 'Hotel Completo', total: 300, por_noche: 75, moneda: 'EUR', impuestos: 20, cancela_hasta: '2032-05-01' },
      { nombre: 'Hotel Sin Extras', total: 280, por_noche: 70, moneda: 'EUR' },
      { nombre: 'Hotel Sin Precio', total: null, disponible: true, moneda: 'EUR' }] }); }""")
    pg.select_option('#bh-h', '3'); pg.wait_for_timeout(1400)
    li = [pg.locator('#bh-lista li').nth(i).inner_text() for i in range(pg.locator('#bh-lista li').count())]
    por = lambda n: next((x for x in li if n in x), '')
    ok('C04.2 con la fuente: total de la estancia, impuestos y cancelación gratis hasta', 'total stay' in por('Completo') and 'taxes' in por('Completo') and 'ancellation until' in por('Completo'), li)
    ok('C04.2 sin la fuente: ni impuestos ni cancelación inventados', 'taxes' not in por('Sin Extras') and 'ancellation' not in por('Sin Extras') and 'total stay' in por('Sin Extras'), li)
    ok('C04.2 disponible sin precio: se dice, sin «NaN» ni importe falso', 'no price to compare' in por('Sin Precio') and 'NaN' not in por('Sin Precio') and '€0' not in por('Sin Precio'), li)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    for ancho in (360, 390):
        pg.set_viewport_size({'width': ancho, 'height': 844})
        estado(pg, hoteles=[HOT(2, 'Florencia', 7, 11, lat=43.7765, lng=11.2480, costo_eur=300)], pagos=[pago(1, 100, comercio='Booking', bruto={'hotel_id': 'p9h2'})], lugares=[dict(id='p9alt1', tipo='hotel', nombre='Alternativa con un nombre bastante largo para probar el ajuste', ciudad='Florencia')])
        sub(pg, 'stays'); ok(f'C04.3 {ancho} px: Stays sin desbordes con distancia, pago y alternativas', sin_desborde(pg))
    ok('Stays: sin errores de página', not errs, errs)
    c.close(); b.close()
print(f'\n{hechas - len(fallas)} de {hechas} comprobaciones'); sys.exit(1 if fallas else 0)
