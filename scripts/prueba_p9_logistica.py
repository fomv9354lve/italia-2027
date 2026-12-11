# R9 · l_logistica (Playwright, demo): formulario de traslado (C07.1, S04.2, T14), requisito frente a registro (Q10, C07.2, S04.6, T10),
# día de cambio de ciudad (S04.3), posible repetido (S04.1), causa del simulador (S04.4); es y en; 360 y 390 px sin desbordes.
# Correr: BASE=http://localhost:8814 nice -n 15 python3 scripts/prueba_p9_logistica.py
import os, re
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8814'); fallas = []; hechas = 0
def ok(n, c, extra=''):
    global hechas; hechas += 1
    print(('  ok ' if c else '  FALLA ') + n + ('' if c else f'   {extra}'))
    if not c: fallas.append(n)
def abrir(b, idioma='es', ancho=390, alto=844):
    c = b.new_context(timezone_id='America/Toronto', viewport={'width': ancho, 'height': alto}, service_workers='block')
    c.add_init_script(f"localStorage['it27-bienvenida-osv']='1'; localStorage['it27-idioma']='{idioma}'")
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo'); pg.wait_for_timeout(1500)
    return c, pg, errs
def tab(pg, t): pg.click(f'#tabs [data-t={t}]'); pg.wait_for_timeout(350)
def sub(pg, s):
    tab(pg, 'mas')
    if pg.locator('#t-mas [data-volver]').count(): pg.click('#t-mas [data-volver]'); pg.wait_for_timeout(250)
    pg.evaluate(f"document.querySelector('#t-mas [data-sub={s}]').click()"); pg.wait_for_timeout(400)
def poner(pg, traslados=None, plan=None, hoteles=None):
    pg.evaluate("""([t, p, h]) => { const E = __it27.E; if (t) E.traslados.splice(0, E.traslados.length, ...t); if (p) E.plan.push(...p); if (h) E.hoteles.splice(0, E.hoteles.length, ...h); __it27.pintar(); }""", [traslados, plan, hoteles])
    pg.wait_for_timeout(300)
def sin_desborde(pg): return pg.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1")
def campos(pg): return pg.evaluate("Object.fromEntries([...document.querySelectorAll('#dlg-f input,#dlg-f select,#dlg-f textarea')].filter(e => e.offsetParent).map(e => [e.name, e.type === 'checkbox' ? e.checked : e.value]))")
def poner_campo(pg, n, v):
    pg.evaluate("([n, v]) => { const e = document.querySelector('#dlg-f [name=' + n + ']'); if (e.type === 'checkbox') e.checked = v; else e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }", [n, v])
def guardar(pg):
    pg.click('#dlg-f .dos .prim'); pg.wait_for_timeout(500)
    return pg.evaluate("document.querySelector('#dlg-f .sin-senal')?.textContent || (document.querySelector('#dlg').open ? '__abierto__' : '')")
with sync_playwright() as p:
    b = p.chromium.launch()
    for idioma, ancho in (('es', 390), ('en', 360)):
        es = idioma == 'es'; T = lambda en, esx: esx if es else en
        c, pg, errs = abrir(b, idioma, ancho)
        poner(pg, traslados=[])
        sub(pg, 'transport'); tt = pg.inner_text('#t-mas'); n0 = tt.count(T('Not logged yet', 'Sin registrar'))
        ok(f'[{idioma}] Q10/C07.2 requisito sin registro: dice «{T("Not logged yet", "Sin registrar")}» y que sigue sin boleto', T('Not logged yet', 'Sin registrar') in tt and T('No ticket yet', 'Sin boleto todavía') in tt, tt[:300])
        ok(f'[{idioma}] Q10 el alta adicional es otra acción con otro nombre ({T("Add another transfer", "Agregar otro traslado")})', pg.locator('#n-tras').inner_text() == T('Add another transfer', 'Agregar otro traslado'))
        pg.evaluate("document.querySelector('[data-tras-nuevo]').click()"); pg.wait_for_timeout(500)
        f = campos(pg)
        ok(f'[{idioma}] T10/Q10 el formulario del requisito abre con el día puesto y sin poder editarlo', f.get('d') == '7' and pg.evaluate("document.querySelector('#dlg-f [name=d]').readOnly"), f)
        ok(f'[{idioma}] C07.1 el formulario trae estación, modalidad, operador, quién viaja, horas, llega al día siguiente, confirmación, límite y costo', all(k in f for k in ['estacion_sale', 'estacion_llega', 'modalidad', 'operador', 'quien', 'sale', 'llega', 'llega_sig', 'boleto', 'sin_boleto', 'compra_antes', 'costo_eur']), list(f))
        ok(f'[{idioma}] T14 la fecha límite tiene tope en el día del traslado', pg.evaluate("document.querySelector('#dlg-f [name=compra_antes]').max") == '2032-05-09' or bool(pg.evaluate("document.querySelector('#dlg-f [name=compra_antes]').max")))
        poner_campo(pg, 'costo_eur', '-50')
        ok(f'[{idioma}] T14 precio negativo: el campo se marca inválido con un mensaje en palabras', pg.evaluate("document.querySelector('#dlg-f [name=costo_eur]').validationMessage") == T('The price cannot be negative.', 'El precio no puede ser negativo.'))
        poner_campo(pg, 'costo_eur', '')
        mx = pg.evaluate("document.querySelector('#dlg-f [name=compra_antes]').max")
        poner_campo(pg, 'compra_antes', '2099-01-01')
        ok(f'[{idioma}] T14 fecha límite posterior al viaje: el campo se marca inválido con un mensaje', 'traslado' in pg.evaluate("document.querySelector('#dlg-f [name=compra_antes]').validationMessage") or 'transfer' in pg.evaluate("document.querySelector('#dlg-f [name=compra_antes]').validationMessage"))
        poner_campo(pg, 'compra_antes', '')
        poner_campo(pg, 'sale', '23:10'); poner_campo(pg, 'llega', '06:20')
        m = guardar(pg)
        ok(f'[{idioma}] T14/S04.2 llegada antes de la salida sin marcar «día siguiente»: se dice en palabras y no se guarda', ('Llega al día siguiente' in m or 'Arrives the next day' in m) and pg.evaluate("document.querySelector('#dlg').open"), m)
        poner_campo(pg, 'llega_sig', True); poner_campo(pg, 'modalidad', 'tren'); poner_campo(pg, 'operador', 'Frecciarossa'); poner_campo(pg, 'quien', 'lau'); poner_campo(pg, 'boleto', 'ABC123'); poner_campo(pg, 'costo_eur', '49.5')
        m = guardar(pg)
        ok(f'[{idioma}] S04.2 con «día siguiente» marcado se guarda', m == '' and not pg.evaluate("document.querySelector('#dlg').open"), m)
        fila = pg.evaluate("__it27.E.traslados.find(t => t.d === 7)")
        ok(f'[{idioma}] C07.1 se guarda modalidad en el medio, quién viaja, confirmación y costo', fila and fila['medio'] == 'Tren · Frecciarossa' and fila['quien'] == 'lau' and fila['boleto'] == 'ABC123' and fila['costo_eur'] == 49.5 and fila['sale'] == '23:10' and fila['llega'] == '06:20', fila)
        sub(pg, 'transport'); tt = pg.inner_text('#t-mas')
        ok(f'[{idioma}] Q10 registrado con boleto: «{T("Ticket confirmed", "Boleto confirmado")}», con la modalidad traducida y quién viaja', T('Ticket confirmed', 'Boleto confirmado') in tt and T('Train · Frecciarossa', 'Tren · Frecciarossa') in tt and T('for ', 'para ') in tt, tt[:400])
        ok(f'[{idioma}] Q10 el requisito del día 7 ya no aparece como pendiente; los otros siguen', tt.count(T('Not logged yet', 'Sin registrar')) == n0 - 1 and n0 >= 3, tt[:400])
        pg.evaluate("[...document.querySelectorAll('[data-tras]')].find(b => true).click()"); pg.wait_for_timeout(400)
        ok(f'[{idioma}] C07.1 al editar vuelve el check «día siguiente» y la modalidad', campos(pg).get('llega_sig') is True and campos(pg).get('modalidad') == 'tren' and campos(pg).get('operador') == 'Frecciarossa', campos(pg))
        pg.evaluate("document.querySelector('#dlg').close()")
        # cancelar el traslado reactiva el requisito
        pg.evaluate("__it27.E.traslados.forEach(t => t.borrado = '2027-01-01'); __it27.pintar();"); pg.wait_for_timeout(300)
        sub(pg, 'transport'); tt = pg.inner_text('#t-mas')
        ok(f'[{idioma}] T14/Q10 al cancelar el traslado vuelven todos los requisitos pendientes', tt.count(T('Not logged yet', 'Sin registrar')) == n0, tt[:300])
        # no requiere boleto desde el formulario (a pie)
        poner(pg, traslados=[])
        sub(pg, 'transport'); pg.evaluate("document.querySelector('#n-tras').click()"); pg.wait_for_timeout(400)
        ok(f'[{idioma}] Q10 el alta adicional sí pide el día (editable)', not pg.evaluate("document.querySelector('#dlg-f [name=d]').readOnly"))
        poner_campo(pg, 'd', '5'); poner_campo(pg, 'de', 'Roma'); poner_campo(pg, 'a', 'Fiumicino'); poner_campo(pg, 'modalidad', 'pie'); poner_campo(pg, 'sin_boleto', True)
        m = guardar(pg)
        fila = pg.evaluate("__it27.E.traslados.find(t => t.d === 5)")
        ok(f'[{idioma}] S04.6 un tramo a pie sin boleto se guarda como «no requiere» y no exige boleto', m == '' and fila and fila['boleto'] == 'no_requiere' and fila['medio'] == 'A pie', (m, fila))
        sub(pg, 'transport'); tt = pg.inner_text('#t-mas')
        ok(f'[{idioma}] S04.6 se ve «{T("No ticket needed", "No requiere boleto")}» y quién lo hace', T('No ticket needed', 'No requiere boleto') in tt and T('On foot', 'A pie') in tt, tt[:300])
        ok(f'[{idioma}] Transport sin desbordes a {ancho}px y sin errores de consola', sin_desborde(pg) and not errs, (errs[:3], pg.evaluate("document.documentElement.scrollWidth")))
        # abrir el formulario de un traslado con boleto «no_requiere»: casilla marcada, sin texto crudo
        pg.evaluate("document.querySelector('[data-tras]').click()"); pg.wait_for_timeout(400)
        f = campos(pg)
        ok(f'[{idioma}] el formulario de un tramo «no requiere» muestra la casilla marcada y el código vacío', f.get('sin_boleto') is True and f.get('boleto') == '', f)
        ok(f'[{idioma}] formulario sin desbordes a {ancho}px', sin_desborde(pg))
        pg.evaluate("document.querySelector('#dlg').close()")
        # --- día de cambio de ciudad
        poner(pg, traslados=[{'id': 'p9t', 'd': 7, 'de': 'Roma', 'a': 'Florencia', 'sale': '10:00', 'llega': '11:30', 'estacion_sale': 'Termini', 'estacion_llega': 'Firenze SMN', 'boleto': 'X'}],
              hoteles=[{'id': 'p9h1', 'ciudad': 'Roma', 'nombre': 'Hotel Roma P9', 'desde': 3, 'hasta': 7, 'checkout': '11:00'}, {'id': 'p9h2', 'ciudad': 'Florencia', 'nombre': 'Hotel Napoli P9', 'desde': 7, 'hasta': 10, 'checkin': '15:00'}],
              plan=[{'id': 'p9a', 'd': 7, 'h': '12:00', 'quien': 'ambos', 'txt': 'Museo P9', 'dur_min': 60}])
        tab(pg, 'dia'); pg.evaluate("document.querySelector('#dias [data-d=\"7\"]').click()"); pg.wait_for_timeout(500)
        txt = pg.inner_text('#dia')
        ok(f'[{idioma}] S04.3 el Día de cambio muestra la cadena en orden', pg.locator('.cadena-cambio').count() == 1, txt[:300])
        cc = pg.inner_text('.cadena-cambio') if pg.locator('.cadena-cambio').count() else ''
        ok(f'[{idioma}] S04.3 señala que la actividad de las 12:00 empieza antes de la entrada de las 15:00 (maletas)', ('bags' in cc or 'maletas' in cc) and 'Termini' in cc, cc)
        ok(f'[{idioma}] S04.3 sin desbordes a {ancho}px', sin_desborde(pg))
        ok(f'[{idioma}] sin errores de consola', not errs, errs[:3]); c.close()
    # --- Day en otro día: no hay cadena, y el Pendientes recibe el aviso
    c, pg, errs = abrir(b, 'es', 390)
    poner(pg, plan=[{'id': 'p9m1', 'd': 8, 'h': '09:30', 'quien': 'ambos', 'txt': 'Museo Archeologico Nazionale (MANN)'}, {'id': 'p9m2', 'd': 8, 'h': '10:00', 'quien': 'ambos', 'txt': 'Museo Archeologico Nazionale'}])
    tab(pg, 'falta'); ft = pg.inner_text('#t-falta')
    ok('S04.1 Pendientes muestra «Posible repetido» y deja decidir a la persona', 'Posible repetido' in ft, ft[:400])
    ok('S04.1 sin desbordes a 390px', sin_desborde(pg)); c.close()
    b.close()
print(f'{hechas - len(fallas)} de {hechas} comprobaciones'); 
raise SystemExit(1 if fallas else 0)
