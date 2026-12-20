# Ola 3 · integridad (v47): indicador de conexión, apariencia, reglas del viaje, día elegido, fechas civiles, idempotencia,
# conexiones, traslado sin sentido y exportación sin secretos. Usa el cliente de Supabase REAL contra un servidor simulado (page.route) y la demo.
# Correr SOLO: BASE=http://localhost:8772 python3 scripts/prueba_ola3_integridad.py   (la mitad de los puntos también en node scripts/prueba_ola3_integridad.mjs)
import os, re, sys, json
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__))))
from ola3_mock import Servidor, contexto
BASE = os.environ.get('BASE', 'http://localhost:8772'); ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:300])
def abrir_real(b, srv, tz='America/Monterrey', init=''):
    c = contexto(b, srv, extra_init=init, tz=tz); pg = c.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)[:160])); pg.on('dialog', lambda d: d.accept())
    pg.goto(f'{BASE}/web/'); pg.wait_for_selector('#app:not([hidden])', timeout=30000); pg.wait_for_timeout(1500); return c, pg
def abrir_demo(b):
    c = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block', locale='en-US')
    c.add_init_script("localStorage['it27-idioma']='en'; localStorage['it27-bienvenida-osv']='1'")
    pg = c.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)[:160]))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo&asistente'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(900); return c, pg
def tab(pg, t): pg.evaluate(f"document.querySelector('#tabs [data-t=\"{t}\"]').click()"); pg.wait_for_timeout(450)
def abre_y_toca(pg, sel):
    pg.evaluate("(s => { const e = document.querySelector(s); for (let n = e; n; n = n.parentElement) if (n.tagName === 'DETAILS') n.open = true; e.click(); })(%r)" % sel); pg.wait_for_timeout(450)
def cuenta(pg):
    # v47: lo que estaba en «Más» (perfil, apariencia, conexiones, exportar) vive en la cuenta, que se abre con el avatar; se despliegan sus secciones
    if not pg.evaluate("(() => { const c = document.querySelector('#t-cuenta'); return !!c && !c.hidden && c.offsetParent !== null; })()"): pg.evaluate("document.querySelector('#yo').click()"); pg.wait_for_timeout(450)
    pg.evaluate("document.querySelectorAll('#t-cuenta details').forEach(d => d.open = true)"); pg.wait_for_timeout(300)
def viaje(pg, sub):
    tab(pg, 'mas'); pg.evaluate(f"document.querySelector('#t-mas [data-sub={sub}]').click()"); pg.wait_for_timeout(450)
def offline_visible(pg): return pg.evaluate("(() => { const o = document.querySelector('#offline'); return !!o && !o.hidden; })()")
def nueva_tarea(pg, txt):
    tab(pg, 'falta'); abre_y_toca(pg, '#n-tarea-p'); pg.fill('#dlg-f [name=txt]', txt); pg.select_option('#dlg-f [name=dueno]', 'osv'); pg.click('#dlg-f .prim'); pg.wait_for_timeout(2500)
def cuenta_demo(pg, t): return pg.evaluate(f"__it27.E.{t}.filter(x => !x.borrado).length")

with sync_playwright() as pw:
    b = pw.chromium.launch()

    print('LED-271 · el indicador refleja el estado real')
    srv = Servidor(); srv.fallan = {'tareas'}; c, pg = abrir_real(b, srv)
    ok('una lectura que falla (una tabla) con el servidor contestando en las demás NO prende «sin conexión»', not offline_visible(pg), pg.inner_text('#offline'))
    c.close()
    srv = Servidor(); srv.rechaza = {'tareas': 500}; c, pg = abrir_real(b, srv)
    nueva_tarea(pg, 'Tarea que el servidor rechaza')
    vis = offline_visible(pg); pend = pg.evaluate("(() => { const p = document.querySelector('#pendientes'); return { v: !p.hidden, t: p.textContent, ti: p.title }; })()")
    ok('cola detenida por un 500 con el servidor contestando lecturas: no dice «sin conexión»', not vis, pg.inner_text('#offline'))
    ok('y la cola dice cuántos y que reintenta solos (Pending (1), título con «retrying»)', pend['v'] and '(1)' in pend['t'] and 'retrying' in pend['ti'], pend)
    c.close()
    srv = Servidor(); c, pg = abrir_real(b, srv); srv.modo = 'caida'
    nueva_tarea(pg, 'Tarea sin red')
    tx = pg.inner_text('#offline') if offline_visible(pg) else ''
    ok('con el servidor caído de verdad sí avisa, y dice cuántos cambios esperan y que reintenta', offline_visible(pg) and re.search(r'1 change waiting, retrying', tx), tx)
    srv.modo = 'ok'; pg.evaluate("window.dispatchEvent(new Event('online'))"); pg.wait_for_timeout(6000)
    ok('al volver el servidor el aviso se quita solo y la cola queda vacía', not offline_visible(pg) and pg.evaluate("document.querySelector('#pendientes').hidden"), pg.inner_text('#offline'))
    c.close()

    print('LED-269 · apariencia: guardar, leer y exportar desde la misma fuente')
    srv = Servidor(); c, pg = abrir_real(b, srv)
    cuenta(pg); abre_y_toca(pg, '#t-cuenta [data-op=vista][data-v=Night]'); abre_y_toca(pg, '#t-cuenta [data-op=piel][data-v=Memphis]'); pg.wait_for_timeout(1200)
    ok('al tocar Noche y Memphis se guardan en el servidor sin pulsar «Save my profile»', srv.datos['perfil'] and srv.datos['perfil'][0]['respuestas'].get('op_vista') == 'Night' and srv.datos['perfil'][0]['respuestas'].get('op_piel') == 'Memphis', srv.datos['perfil'])
    pg.reload(); pg.wait_for_selector('#app:not([hidden])'); pg.wait_for_timeout(1800); cuenta(pg)
    ok('tras recargar, el modo Noche sigue aplicado', pg.evaluate("document.body.classList.contains('noche')"))
    ok('y el formulario del perfil muestra Night y Memphis marcados', pg.evaluate("(() => { const on = v => document.querySelector(`#t-cuenta [data-op][data-v=${v}]`)?.classList.contains('on'); return on('Night') && on('Memphis'); })()"))
    pg.evaluate("(() => { const f = document.querySelector('#f-perfil'); f.querySelector('[name=apodo_otro]').value = 'Mimi'; f.requestSubmit(); })()"); pg.wait_for_timeout(1200)
    r = srv.datos['perfil'][0]['respuestas']
    ok('guardar el perfil completo no pisa la apariencia con un valor viejo del formulario', r.get('op_vista') == 'Night' and r.get('op_piel') == 'Memphis' and r.get('apodo_otro') == 'Mimi', r)
    with pg.expect_download() as d: pg.evaluate("document.querySelector('#exportar').click()")
    exp = json.load(open(d.value.path(), encoding='utf-8'))
    ok('la exportación trae la apariencia (vista, estilo)', (exp.get('apariencia') or {}).get('vista') == 'Night' and exp['apariencia'].get('estilo') == 'Memphis', exp.get('apariencia'))
    ok('y la fila del perfil con op_vista y op_piel', any(f.get('respuestas', {}).get('op_vista') == 'Night' for f in exp['tablas'].get('perfil', [])), exp['tablas'].get('perfil'))
    c.close()

    print('LED-268 C45-01 · reglas del viaje visibles aunque el perfil esté vacío')
    srv = Servidor(); c, pg = abrir_real(b, srv); cuenta(pg)
    t = pg.evaluate("document.querySelector('#t-cuenta').innerText")
    ok('el avance dice 0 of 5 y, junto, las reglas del viaje que ya se aplican (vegetariana, carne o mariscos; v52: sin peceras)', '0 of 5' in t and pg.evaluate("!!document.querySelector('#t-cuenta .perfil-reglas')") and all(x in pg.inner_text('#t-cuenta .perfil-reglas') for x in ('vegetarian', 'meat or seafood')) and not re.search(r'tank', pg.inner_text('#t-cuenta .perfil-reglas'), re.I), t[:300])
    c.close()

    print('LED-270 · el día elegido sobrevive a recargar')
    srv = Servidor(); c, pg = abrir_real(b, srv)
    pg.evaluate("document.querySelector('#dias [data-d=\"9\"]').click()"); pg.wait_for_timeout(500)
    pg.reload(); pg.wait_for_selector('#app:not([hidden])'); pg.wait_for_timeout(1800)
    ok('tras recargar sigue en el día 9', pg.evaluate("document.querySelector('#dias .on')?.dataset.d") == '9', pg.evaluate("document.querySelector('#dias .on')?.dataset.d"))
    c.close()
    srv = Servidor(); c = contexto(b, srv, tz='Europe/Rome'); pg = c.new_page(); pg.clock.set_fixed_time('2032-05-10T12:00:00+02:00')
    pg.goto(f'{BASE}/web/'); pg.wait_for_selector('#app:not([hidden])', timeout=30000); pg.wait_for_timeout(1500)
    ok('durante el viaje, sin nada guardado, abre el día de hoy (10)', pg.evaluate("document.querySelector('#dias .on')?.dataset.d") == '10', pg.evaluate("document.querySelector('#dias .on')?.dataset.d"))
    c.close()

    print('S45-02 / G45-01 · fechas civiles sin correr por la zona horaria')
    for tz, esperado_c, esperado_p in (('America/Monterrey', 'December 9', '2032-05-04'), ('Europe/Rome', 'December 10', '2032-05-05')):
        srv = Servidor(); srv.creds = [{'alcance': 'pagos', 'pista': 'abcd', 'creada': '2026-12-10T03:30:00Z', 'usada': None}]
        srv.datos['pagos'] = [{'id': 'pg1', 'fecha': '2032-05-05T02:00:00Z', 'monto': 10, 'moneda': 'EUR', 'comercio': 'Cafe', 'pagado_por': 'osv', 'reparto': 'mitad', 'borrado': None}]
        c, pg = abrir_real(b, srv, tz=tz); cuenta(pg); pg.evaluate("document.querySelector('#d-conexiones').open = true"); pg.wait_for_timeout(900)
        est = pg.evaluate("document.querySelector('[data-alcance=pagos] .estado-cred')?.textContent")
        ok(f'{tz}: la conexión creada el 10-dic 03:30 UTC se muestra como «{esperado_c}» (hora local)', f'created {esperado_c}' in (est or ''), est)
        tab(pg, 'gastos'); pg.evaluate("document.querySelector('button[data-edp=pg1]').click()"); pg.wait_for_timeout(500)
        v = pg.evaluate("document.querySelector('#dlg-f [name=fecha]')?.value")
        ok(f'{tz}: el pago guardado a las 02:00 UTC se edita con su día local {esperado_p}', v == esperado_p, v)
        c.close()

    print('C45-03 · conexiones siempre terminan en un estado claro')
    srv = Servidor(); srv.creds_error = True; c, pg = abrir_real(b, srv); cuenta(pg); pg.evaluate("document.querySelector('#d-conexiones').open = true"); pg.wait_for_timeout(1200)
    tx = pg.inner_text('#conexiones')
    ok('con la lectura rechazada no se queda en «Loading…»: dice que no se pudo y ofrece reintentar', 'Loading' not in tx and 'could not be loaded' in tx and pg.evaluate("!!document.querySelector('#conexiones [data-cred=reintentar]')"), tx[:200])
    srv.creds_error = False; pg.evaluate("document.querySelector('#conexiones [data-cred=reintentar]')?.click()"); pg.wait_for_timeout(1200)
    tx = pg.inner_text('#conexiones')
    ok('al reintentar con el servidor bien se ve la lista (sin aviso de error)', 'could not be loaded' not in tx and 'Loading' not in tx and 'Not set up' in tx, tx[:200])
    c.close()

    print('Exportación sin secretos de conexiones activas')
    srv = Servidor(); c, pg = abrir_real(b, srv); cuenta(pg); pg.evaluate("document.querySelector('#d-conexiones').open = true"); pg.wait_for_timeout(600)
    pg.evaluate("document.querySelector('#conexiones [data-cred=emitir][data-alcance=pagos]').click()"); pg.wait_for_timeout(500); pg.evaluate("document.querySelector('#dlg-f [value=si]').click()"); pg.wait_for_timeout(900)  # ola 5: Conectar pide confirmar
    ok('(preparación) el secreto recién emitido está en pantalla', 'TOKEN-SECRETO-ABC123' in pg.inner_text('#t-cuenta') or 'TOKEN-SECRETO-ABC123' in ' '.join(pg.evaluate("[...document.querySelectorAll('#t-cuenta input')].map(i => i.value)")))
    with pg.expect_download() as d: pg.evaluate("document.querySelector('#exportar').click()")
    txt = open(d.value.path(), encoding='utf-8').read()
    ok('el archivo exportado no contiene el secreto, ni claves token/secreto/credencial/pista', 'TOKEN-SECRETO' not in txt and not re.search(r'"(token|secreto|credencial|pista|token_ingesta)[a-z_]*"', txt, re.I), re.findall(r'"(?:token|secreto|credencial|pista)[a-z_]*"', txt))
    c.close()

    print('Demo · traslado, asistente e idempotencia')
    c, pg = abrir_demo(b); viaje(pg, 'transport'); abre_y_toca(pg, '#n-tras')
    pg.fill('#dlg-f [name=de]', 'Roma'); pg.fill('#dlg-f [name=a]', 'roma'); n0 = cuenta_demo(pg, 'traslados')
    pg.click('#dlg-f .prim'); pg.wait_for_timeout(500)
    ok('origen igual a destino: avisa una vez y el formulario sigue abierto sin guardar', pg.evaluate("document.querySelector('#dlg').open") and 'both' in pg.inner_text('#dlg-f .sin-senal') and cuenta_demo(pg, 'traslados') == n0, pg.evaluate("document.querySelector('#dlg-f .sin-senal')?.textContent"))
    pg.click('#dlg-f .prim'); pg.wait_for_timeout(800)
    ok('con un segundo toque (lo confirma) se guarda una sola fila', cuenta_demo(pg, 'traslados') == n0 + 1 and not pg.evaluate("document.querySelector('#dlg').open"), cuenta_demo(pg, 'traslados') - n0)
    c.close()
    c, pg = abrir_demo(b); n0 = cuenta_demo(pg, 'plan'); pg.click('#h-as'); pg.wait_for_timeout(400); pg.fill('#as-t', 'cena'); pg.click('#as-ir'); pg.wait_for_timeout(900)
    pg.evaluate("document.querySelectorAll('[data-cf]').forEach(e => { e.value = 'ambos'; })"); pg.evaluate("document.querySelectorAll('[data-cambio] input[data-cf]').forEach(e => { e.value = '13:00'; })")  # v53 (ASI-01): a las 10:00 ya no cabe (Mia aterriza a las 10:20) y la app la rechaza con razón
    pg.click('#as-ok'); pg.wait_for_timeout(1500)
    ok('«Add these» guarda las dos propuestas una sola vez', cuenta_demo(pg, 'plan') == n0 + 2, cuenta_demo(pg, 'plan') - n0)
    ok('y tras guardar no queda ningún botón «Add» que permita repetir la acción', pg.evaluate("!document.querySelector('#as-ok')"))
    n1 = cuenta_demo(pg, 'plan'); pg.evaluate("document.querySelector('#as-ok')?.click()"); pg.wait_for_timeout(500)
    ok('tocar de nuevo no duplica', cuenta_demo(pg, 'plan') == n1)
    c.close()
    c, pg = abrir_demo(b)
    n0 = cuenta_demo(pg, 'plan'); pg.click('#nuevo-item'); pg.wait_for_timeout(300); pg.fill('#dlg-f [name=txt]', 'Actividad doble'); pg.fill('#dlg-f [name=h]', '10:00'); pg.dblclick('#dlg-f .prim'); pg.wait_for_timeout(1200)
    ok('doble toque en Guardar de una actividad: UNA fila', cuenta_demo(pg, 'plan') == n0 + 1, cuenta_demo(pg, 'plan') - n0)
    tab(pg, 'falta'); n0 = cuenta_demo(pg, 'tareas'); abre_y_toca(pg, '#n-tarea-p'); pg.fill('#dlg-f [name=txt]', 'Tarea doble'); pg.select_option('#dlg-f [name=dueno]', 'osv'); pg.dblclick('#dlg-f .prim'); pg.wait_for_timeout(1200)
    ok('doble toque en Guardar de una tarea: UNA fila', cuenta_demo(pg, 'tareas') == n0 + 1, cuenta_demo(pg, 'tareas') - n0)
    viaje(pg, 'transport'); n0 = cuenta_demo(pg, 'traslados'); abre_y_toca(pg, '#n-tras'); pg.fill('#dlg-f [name=de]', 'Roma'); pg.fill('#dlg-f [name=a]', 'Napoli'); pg.dblclick('#dlg-f .prim'); pg.wait_for_timeout(1200)
    ok('doble toque en Guardar de un traslado: UNA fila', cuenta_demo(pg, 'traslados') == n0 + 1, cuenta_demo(pg, 'traslados') - n0)
    viaje(pg, 'stays'); n0 = cuenta_demo(pg, 'hoteles'); abre_y_toca(pg, '#n-hotel'); pg.click('#bh-mano'); pg.wait_for_timeout(500); pg.fill('#dlg-f [name=nombre]', 'Hotel doble'); pg.dblclick('#dlg-f .prim'); pg.wait_for_timeout(1200)
    ok('doble toque en Guardar de un hotel: UNA fila', cuenta_demo(pg, 'hoteles') == n0 + 1, cuenta_demo(pg, 'hoteles') - n0)
    tab(pg, 'gastos'); n0 = cuenta_demo(pg, 'pagos'); pg.click('#n-pago'); pg.wait_for_timeout(300); pg.fill('#dlg-f [name=monto]', '12.5'); pg.dblclick('#dlg-f .prim'); pg.wait_for_timeout(1200)
    ok('doble toque en Guardar de un pago: UNA fila', cuenta_demo(pg, 'pagos') == n0 + 1, cuenta_demo(pg, 'pagos') - n0)
    ok('sin errores de página', not pg.errs, pg.errs[:3])
    c.close(); b.close()
print(f'{ok_n} de {ok_n + fallas}'); sys.exit(1 if fallas else 0)
