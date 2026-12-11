# Ola 5 · paquete «dia_ficha», en la demo (Teo y Mia). Correr SOLO:
#   BASE=http://localhost:8804 nice -n 15 python3 scripts/prueba_ola5_dia_ficha.py
import os, re
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8804')
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:400])
def abrir(b, idioma='en'):
    c = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block', locale='en-US', timezone_id='Europe/Rome')
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)[:200]))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(900)
    return c, pg
def dia(pg, d): pg.evaluate(f"document.querySelector('#dias [data-d=\"{d}\"]').click()"); pg.wait_for_timeout(450)
def it(pg, js, *a): return pg.evaluate("(a) => { const I = window.__it27; " + js + " }", list(a))

with sync_playwright() as pw:
    b = pw.chromium.launch()

    print('1 · H2: el traslado del día de cambio de ciudad sale en su hora, antes de las actividades de la ciudad nueva')
    c, pg = abrir(b); dia(pg, 7)
    it(pg, "I.E.plan.push({ id: 'x-c', d: 7, h: '12:00', quien: 'ambos', txt: 'Cena prueba H2' }, { id: 'x-t', d: 7, h: '14:00', quien: 'ambos', txt: 'Tarde prueba H2' }); I.pintar();")
    pos = pg.evaluate("() => { const k = document.querySelector('#dia .hilo').cloneNode(true); k.querySelectorAll('.cadena-cambio').forEach(x => x.remove()); document.body.append(k); const h = k.innerText; k.remove(); return [h.search(/Leaves 10:00/), h.indexOf('Cena prueba H2'), h.indexOf('Tarde prueba H2')]; }")
    ok('H2: «Leaves 10:00» antes de la actividad de las 12:00 y de la de las 14:00, dentro de la lista del día', 0 <= pos[0] < pos[1] < pos[2], pos)
    c.close()

    print('2 · LED-131 y LED-186: la ficha no imprime como dirección el nombre del lugar')
    c, pg = abrir(b); dia(pg, 6)
    it(pg, "I.E.plan.push({ id: 'x-rep', d: 6, h: '11:07', quien: 'ambos', txt: 'Mercato Prueba', lugar: 'Mercato Prueba' }, { id: 'x-dir', d: 6, h: '11:41', quien: 'ambos', txt: 'Otro Mercato', lugar: 'Via Roma 1, Firenze' }); I.pintar();")
    pg.click('#dia [data-ficha="x-rep"]'); pg.wait_for_timeout(500); h1 = pg.inner_text('#hoja')
    ok('dirección igual al nombre: la ficha NO muestra la fila «Address»', 'Address' not in h1 and 'Mercato Prueba' in h1, h1[:300])
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300)
    if pg.locator('#hoja').is_visible():
        pg.evaluate("document.querySelector('#hoja .hj-cerrar')?.click()"); pg.wait_for_timeout(300)
    pg.click('#dia [data-ficha="x-dir"]'); pg.wait_for_timeout(500); h2 = pg.inner_text('#hoja')
    ok('control: una dirección real sí se muestra', 'Address' in h2 and 'Via Roma 1, Firenze' in h2, h2[:300])
    c.close()

    print('3 · LED-217: sin conexión el mapa dice que es parcial (una sola línea, sin diálogo)')
    c, pg = abrir(b); dia(pg, 6)
    ok('con conexión: la línea del mapa no se ve', pg.locator('#mapa-parcial').is_hidden())
    c.set_offline(True); pg.wait_for_timeout(600)
    t = pg.inner_text('#mapa-parcial') if pg.locator('#mapa-parcial').is_visible() else ''
    ok('sin conexión: una línea visible bajo el mapa, en inglés', t == 'No connection: the map only shows areas you already viewed.', t)
    ok('una sola línea en la pantalla y ningún diálogo abierto', pg.locator('#mapa-parcial').count() == 1 and not pg.evaluate("[...document.querySelectorAll('dialog')].some(d => d.open)"))
    c.set_offline(False); pg.wait_for_timeout(600)
    ok('al volver la conexión la línea se quita', pg.locator('#mapa-parcial').is_hidden())
    c.close()
    c, pg = abrir(b, 'es'); dia(pg, 6); c.set_offline(True); pg.wait_for_timeout(600)
    t = pg.inner_text('#mapa-parcial') if pg.locator('#mapa-parcial').is_visible() else ''
    ok('en español: «Sin conexión: el mapa solo muestra las zonas que ya viste.»', t == 'Sin conexión: el mapa solo muestra las zonas que ya viste.', t); c.close()

    print('4 · LED-218: «servidor no disponible» no se confunde con «sin internet»')
    c, pg = abrir(b)
    c.set_offline(True); pg.wait_for_timeout(600); t_sin = pg.inner_text('#offline'); c.set_offline(False); pg.wait_for_timeout(400)
    ok('el aparato sin red: «Offline»', t_sin.startswith('Offline') and 'Server not available' not in t_sin, t_sin)
    it(pg, "I.marcarRed(true);"); pg.wait_for_timeout(300); t_srv = pg.inner_text('#offline')
    ok('red del aparato bien pero el servidor no contesta: «Server not available», no «Offline»', t_srv.startswith('Server not available') and not t_srv.startswith('Offline'), t_srv)
    it(pg, "I.marcarRed(false);"); pg.wait_for_timeout(300)
    ok('si todo está bien no queda ningún aviso permanente (el silencio ya significa «todo guardado»)', pg.locator('#offline').is_hidden())
    c.close()
    c, pg = abrir(b, 'es'); it(pg, "I.marcarRed(true);"); pg.wait_for_timeout(300); t = pg.inner_text('#offline')
    ok('en español: «Servidor no disponible»', t.startswith('Servidor no disponible'), t); c.close()

    print('5 · LED-067: actividad sin hora')
    c, pg = abrir(b); dia(pg, 6)
    n_antes = pg.evaluate("document.querySelectorAll('#dia .paso').length")
    pg.click('#nuevo-item')
    ok('el campo de hora ya no es obligatorio', pg.evaluate("!document.querySelector('#dlg-f [name=h]').required"))
    pg.fill('#dlg-f [name=h]', ''); pg.fill('#dlg-f [name=txt]', 'Pasear sin prisa'); pg.click('#dlg-f button.prim[value=si]'); pg.wait_for_timeout(900)
    ok('se guarda sin hora (el diálogo se cierra)', not pg.evaluate("document.querySelector('#dlg').open"))
    sec = pg.evaluate("() => { const s = document.querySelector('#dia .sin-hora'); if (!s) return null; const pasos = [...document.querySelectorAll('#dia .paso:not(.sin-hora-fila)')]; const ult = pasos.at(-1); return { titulo: s.querySelector('.sin-hora-t').textContent, txt: s.innerText, despues: !ult || !!(ult.compareDocumentPosition(s) & Node.DOCUMENT_POSITION_FOLLOWING) }; }")
    ok('aparece bajo el rótulo «No time set», al final del día', sec and sec['titulo'] == 'No time set' and 'Pasear sin prisa' in sec['txt'] and sec['despues'], sec)
    ok('no cuenta como paso del hilo con hora', pg.evaluate("document.querySelectorAll('#dia .paso:not(.sin-hora-fila)').length") == n_antes)
    avisos = it(pg, "return I.E.plan.find(p => p.txt === 'Pasear sin prisa')?.h")
    ok('se guardó con h vacío (la columna es obligatoria: no se manda null)', avisos == '', avisos)
    pg.click('#dia .sin-hora [data-ficha]'); pg.wait_for_timeout(500)
    ok('su ficha abre', pg.locator('#hoja').is_visible() and 'Pasear sin prisa' in pg.inner_text('#hoja'))
    pg.evaluate("document.querySelector('#hoja .hj-cerrar')?.click()"); pg.wait_for_timeout(300)
    pg.click('#dia .sin-hora [data-plan]'); pg.wait_for_timeout(500)
    ok('«Edit» abre el formulario con la hora vacía', pg.evaluate("document.querySelector('#dlg-f [name=txt]')?.value") == 'Pasear sin prisa' and pg.evaluate("document.querySelector('#dlg-f [name=h]').value") == '')
    pg.click('#dlg-f button[value=no], #dlg-f button.sec'); pg.wait_for_timeout(300)
    h_choque = it(pg, "return I.E.plan.filter(p => p.d === 6 && !p.borrado).length")
    ok('sin errores de JavaScript', not pg.errs, pg.errs[:3])
    c.close()
    c, pg = abrir(b, 'es'); dia(pg, 6); it(pg, "I.E.plan.push({ id: 'x-sh', d: 6, h: '', quien: 'ambos', txt: 'Sin hora ES' }); I.pintar();")
    ok('en español el rótulo es «Sin hora»', pg.inner_text('#dia .sin-hora-t') == 'Sin hora', pg.inner_text('#dia .sin-hora-t')); c.close()
    b.close()
print(f'\n{ok_n} pasan, {fallas} fallan de {ok_n + fallas}')
raise SystemExit(1 if fallas else 0)
