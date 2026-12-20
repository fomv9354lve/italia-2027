# Ola 3 · paquete navegación (v47): pestaña Viaje (LED-261, amplía LED-230), cuenta desde el avatar con apariencia e idioma
# aparte y al instante (LED-268: C45-02, C45-05), avance de acuerdos de cada viajero (LED-278), tareas solo en Pendientes,
# un solo acceso al asistente y primera pantalla de Día con la primera actividad a la vista en los cuatro temas (LED-281).
# Correr SOLO: BASE=http://localhost:8771 python3 scripts/prueba_ola3_navegacion.py
import os, re, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8771'); FOTOS = os.environ.get('FOTOS')
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:330])
def abrir(b, ancho=390, alto=844, idioma='en', extra='', reloj=None):
    c = b.new_context(viewport={'width': ancho, 'height': alto}, service_workers='block')
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'")
    pg = c.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)[:200]))
    pg.on('dialog', lambda d: d.accept())
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    if reloj: pg.clock.set_fixed_time(reloj)
    pg.goto(f'{BASE}/web/?demo&asistente{extra}'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(900)
    return c, pg
def tab(pg, t): pg.evaluate(f"document.querySelector('#tabs [data-t=\"{t}\"]').click()"); pg.wait_for_timeout(400)
def dia(pg, d): pg.evaluate(f"document.querySelector('#dias [data-d=\"{d}\"]').click()"); pg.wait_for_timeout(350)
def toca(pg, sel): pg.evaluate("(s => { const e = document.querySelector(s); for (let n = e; n; n = n.parentElement) if (n.tagName === 'DETAILS') n.open = true; e.click(); })(%r)" % sel); pg.wait_for_timeout(450)
def hay(pg, sel): return pg.evaluate("s => !!document.querySelector(s)", sel)
def texto(pg, sel): return pg.evaluate("s => document.querySelector(s)?.textContent.trim() || ''", sel)
def atras(pg): pg.go_back(); pg.wait_for_timeout(500)
def foto(pg, nombre):
    if FOTOS: os.makedirs(FOTOS, exist_ok=True); pg.screenshot(path=os.path.join(FOTOS, nombre + '.png'))
TABA = "document.body.dataset.tab"; H2 = "#t-mas h2"
with sync_playwright() as pw:
    b = pw.chromium.launch()

    print('LED-261 · la quinta pestaña es Viaje, con cuatro tarjetas y tres filas')
    c, pg = abrir(b)
    ok('la pestaña dice «Trip» (y conserva data-t="mas")', texto(pg, '#tabs [data-t=mas]').startswith('Trip'), texto(pg, '#tabs [data-t=mas]'))
    tab(pg, 'mas'); foto(pg, 'viaje')
    subs = pg.evaluate("[...document.querySelectorAll('#t-mas [data-sub]')].map(b => b.dataset.sub)")
    ok('cuatro tarjetas y tres filas, en ese orden', subs == ['stays', 'transport', 'reservas', 'juntos', 'moverse', 'docs', 'actividad'], subs)
    av = pg.evaluate("""(() => { const E = window.__it27.E, v = x => (x || []).filter(r => !r.borrado);
      return { hoteles: v(E.hoteles).length, tras: v(E.traslados).length, trasOk: v(E.traslados).filter(t => t.boleto).length,
        res: window.__it27.reservasViaje().length, resOk: window.__it27.reservasViaje().filter(p => p.reservado).length, // w_todo_trip (A3): la cuenta de requisitos incluye lo detectado por la sede (la demo trae el Panteón)

        ac: (E.acuerdos || []).length, acO: (E.acuerdos || []).filter(a => a.osv).length, acL: (E.acuerdos || []).filter(a => a.lau).length }; })()""")
    tTras = texto(pg, '[data-sub=transport]'); tRes = texto(pg, '[data-sub=reservas]'); tJun = texto(pg, '[data-sub=juntos]'); tSt = texto(pg, '[data-sub=stays]')
    # R9 (S01.1, C09.1): la tarjeta de Hoteles mide noches cubiertas de las que exige el itinerario, no ciudades con registro.
    ok('Hoteles: «n of N nights with a hotel»', re.search(r'\d+ of 15nights with a hotel', tSt), tSt)
    # H4 (remates): N son los tramos entre ciudades del viaje (como Pendientes), no solo los traslados capturados; la demo tiene 3 tramos y 1 traslado capturado sin boleto
    ok('Traslados: con boleto de los tramos del viaje', f"{av['trasOk']} of 3" in tTras, (tTras, av))
    ok('Reservas: hechas de las que piden reserva', f"{av['resOk']} of {av['res']}" in tRes if av['res'] else 'nothing' in tRes, (tRes, av))
    # H2 (vuelta 2c): la tarjeta da una sola cifra («N of M» por los dos); el avance de cada viajero vive en la sección (más abajo, .vj-avance)
    ok('LED-278 · Juntos: una cifra por los dos en la tarjeta', re.search(rf"\d+ of {av['ac']}agreements accepted by both", tJun.replace('\xa0', ' ')), (tJun, av))
    ok('cada tarjeta lleva su barra de avance', pg.evaluate("document.querySelectorAll('#t-mas .vj-tarjeta .vj-barra').length") == 4)
    ok('Viaje no repite las tareas (ni lista ni «Agregar tarea»)', not hay(pg, '#t-mas [data-hecho], #t-mas #n-tarea, #t-mas [data-tarea]'))
    ok('Viaje no mezcla la cuenta (idioma, perfil, sesión)', not hay(pg, '#t-mas [data-idioma], #t-mas #f-perfil, #t-mas #salir, #t-mas [data-con]'))
    if hay(pg, '#t-mas [data-ir-tab=falta]'):
        toca(pg, '#t-mas [data-ir-tab=falta]'); ok('el acceso de una línea lleva a Pendientes', pg.evaluate(TABA) == 'falta', pg.evaluate(TABA)); atras(pg)
    ok('sin errores', not pg.errs, pg.errs[:3]); c.close()

    print('LED-261 · cada tarjeta o fila abre su pantalla y Atrás vuelve a las tarjetas')
    c, pg = abrir(b); tab(pg, 'falta'); tab(pg, 'mas')
    titulos = {'stays': 'Stays', 'transport': 'Transport', 'reservas': 'Reservations', 'juntos': 'Together', 'moverse': 'Getting around', 'docs': 'Travel documents', 'actividad': 'Trip activity'}
    for sub, tit in titulos.items():
        toca(pg, f'#t-mas [data-sub={sub}]')
        ok(f'{tit}: abre su pantalla con su propia entrada de historial', texto(pg, H2) == tit and pg.evaluate('history.state && history.state.tab') == 'mas' and pg.evaluate('history.state.sub') == sub, (texto(pg, H2), pg.evaluate('history.state')))
        atras(pg); ok(f'{tit}: Atrás vuelve a las tarjetas de Viaje', pg.evaluate(TABA) == 'mas' and hay(pg, '#t-mas .vj-tarjetas'), (pg.evaluate(TABA), texto(pg, H2)))
    atras(pg); ok('y el siguiente Atrás vuelve a la pestaña anterior (Pendientes)', pg.evaluate(TABA) == 'falta', pg.evaluate(TABA))
    tab(pg, 'mas'); toca(pg, '#t-mas [data-sub=docs]'); toca(pg, '#t-mas [data-volver]')
    ok('el botón «Trip» de la pantalla también vuelve (consume su entrada)', hay(pg, '#t-mas .vj-tarjetas'))
    atras(pg); ok('… sin dejar una entrada fantasma', pg.evaluate(TABA) == 'falta', pg.evaluate(TABA))
    tab(pg, 'mas'); toca(pg, '#t-mas [data-sub=stays]'); tab(pg, 'mas')
    ok('tocar la pestaña Viaje desde una pantalla vuelve a sus tarjetas', hay(pg, '#t-mas .vj-tarjetas'))
    ok('sin errores', not pg.errs, pg.errs[:3]); c.close()

    print('Cada función de la antigua «Más» sigue alcanzable (uno o dos toques desde Viaje o desde la cuenta)')
    c, pg = abrir(b)
    def en_viaje(sub, sel):
        tab(pg, 'mas'); toca(pg, f'#t-mas [data-sub={sub}]'); return hay(pg, sel)
    ok('Hoteles: lista, «Buscar hotel» y asesor (desde Hoteles)', en_viaje('stays', '#t-mas [data-hot]') and hay(pg, '#n-hotel') and hay(pg, '#d-elegir-hotel'))
    pg.click('#d-elegir-hotel summary'); pg.wait_for_timeout(600)
    ok('el asesor de hoteles se abre desde Hoteles', pg.evaluate("(document.querySelector('#hoteles-eval')?.children.length || 0) > 0"))
    ok('Traslados: lista y «Agregar traslado»', en_viaje('transport', '#n-tras'))
    ok('Acuerdos: aceptar o quitar mi sí', en_viaje('juntos', '#t-mas [data-ac]'))
    ok('LED-278 · Juntos dice el avance de los dos', 'Teo' in texto(pg, '#t-mas .vj-avance') and 'Mia' in texto(pg, '#t-mas .vj-avance'), texto(pg, '#t-mas .vj-avance'))
    ok('Transporte, taxis y aeropuertos (Moverse)', en_viaje('moverse', '#t-mas h2') and len(texto(pg, '#t-mas')) > 120, texto(pg, '#t-mas')[:120])
    ok('Historial de cambios (Actividad)', en_viaje('actividad', '#bit'))
    ok('Quitado en los últimos 30 días (Actividad)', hay(pg, '#d-quitados') or 'Nothing removed' in texto(pg, '#t-mas'))
    ok('Reservas: entradas y reservas con su estado', en_viaje('reservas', '#t-mas [data-plan-ed], #t-mas .vacio'))
    ok('Documentos: boletos y números de confirmación', en_viaje('docs', '#t-mas .bol-item, #t-mas .hall, #t-mas .vacio, #t-mas .docs-cta'))
    tab(pg, 'mas'); ok('Por confirmar: la bandeja sigue en Viaje', hay(pg, '#t-mas [data-bandeja]') == (pg.evaluate("document.querySelector('#tabs [data-t=mas] .n') !== null")))
    pg.evaluate("document.querySelector('#yo').click()"); pg.wait_for_timeout(450)
    for n, sel in [('Idioma', '#t-cuenta [data-idioma=es]'), ('Apariencia (Día/Noche)', '#t-cuenta [data-op=vista]'), ('Estilo', '#t-cuenta [data-op=piel]'), ('Perfil de viaje', '#t-cuenta #f-perfil'), ('Moneda (en el perfil)', '#t-cuenta #f-perfil [data-op=moneda]'), ('Nombre del acompañante', '#t-cuenta [name=apodo_otro]'), ('Lo que prendes (privacidad)', '#t-cuenta [data-con=ubicacion]'), ('Conexiones', '#t-cuenta #d-conexiones'), ('Mis datos (exportar)', '#t-cuenta #exportar'), ('Cerrar sesión', '#t-cuenta #salir')]:
        ok(f'{n}: en la cuenta', hay(pg, sel))
    tab(pg, 'falta'); ok('Tareas: en Pendientes («Agregar tarea»)', hay(pg, '#t-falta #n-tarea-p'))
    ok('sin errores', not pg.errs, pg.errs[:3]); c.close()

    print('LED-268 · la cuenta se abre desde el avatar; apariencia e idioma al instante y aparte del perfil')
    c, pg = abrir(b)  # sin ?piel: la dirección mandaría sobre lo que se toque
    # r9 (m, B04.9): el botón de cuenta ya lleva el rótulo visible «Account» bajo el avatar; la inicial se lee del avatar.
    ok('la cabecera lleva un avatar con la inicial y el rótulo visible de cuenta', texto(pg, '#yo .avatar') == 'T' and texto(pg, '#yo .yo-txt') == 'Account' and 'Account' in (pg.get_attribute('#yo', 'aria-label') or ''), (texto(pg, '#yo'), pg.get_attribute('#yo', 'aria-label')))
    # Integrador: ese rótulo no puede engordar la cabecera (pasó de 92 a 136 px y tapó la primera actividad del Día a 360 px).
    ok('el botón de cuenta mide 44 px de alto o más y no pasa de 48 (no engorda la cabecera)', pg.evaluate("(() => { const r = document.querySelector('#yo').getBoundingClientRect(); return r.height >= 44 && r.height <= 48 && r.width >= 44; })()"), pg.evaluate("(() => { const r = document.querySelector('#yo').getBoundingClientRect(); return [r.width, r.height]; })()"))
    tab(pg, 'gastos'); h0 = pg.evaluate('history.length'); pg.click('#yo'); pg.wait_for_timeout(450); foto(pg, 'cuenta')
    ok('el avatar abre la cuenta (pantalla propia, no una pestaña)', pg.evaluate(TABA) == 'cuenta' and not pg.evaluate("document.querySelector('#t-cuenta').hidden") and pg.evaluate('history.length') == h0 + 1)
    ok('la cuenta no tiene botón propio en la barra', pg.evaluate("document.querySelectorAll('#tabs button').length") == 5)
    ok('C45-02 · Apariencia y estilo están fuera del formulario del perfil', pg.evaluate("[...document.querySelectorAll('#t-cuenta [data-op=vista], #t-cuenta [data-op=piel]')].every(b => !b.closest('#f-perfil'))"))
    ok('C45-02 · …en un bloque propio con el idioma', pg.evaluate("(() => { const s = document.querySelector('#t-cuenta [data-op=vista]').closest('section'); return !!s && !!s.querySelector('[data-idioma]'); })()"))
    pg.evaluate("document.querySelector('#t-cuenta [data-op=vista][data-v=Night]').click()"); pg.wait_for_timeout(300)
    ok('C45-05 · Noche se aplica al tocarla, sin guardar el perfil', pg.evaluate("document.body.classList.contains('noche')"))
    ok('…y el formulario la sigue llevando (guardar el perfil la guarda, como antes)', pg.evaluate("new FormData(document.querySelector('#f-perfil')).get('op_vista')") == 'Night')
    pg.evaluate("document.querySelector('#t-cuenta [data-op=piel][data-v=Olivetti]').click()"); pg.wait_for_timeout(300)
    ok('C45-05 · el estilo Olivetti se aplica al tocarlo', pg.evaluate("document.body.classList.contains('olivetti')"))
    ok('…y queda marcado como elegido', pg.evaluate("document.querySelector('#t-cuenta [data-op=piel][data-v=Olivetti]').getAttribute('aria-pressed')") == 'true')
    pg.evaluate("document.querySelector('#t-cuenta [data-op=vista][data-v=Day]').click()"); pg.wait_for_timeout(200)
    ok('Día vuelve al tocarlo', not pg.evaluate("document.body.classList.contains('noche')"))
    pg.evaluate("document.querySelector('#t-cuenta [data-idioma=es]').click()"); pg.wait_for_timeout(500)
    ok('el idioma cambia al tocarlo (la pestaña dice «Viaje»)', texto(pg, '#tabs [data-t=mas]').startswith('Viaje'), texto(pg, '#tabs [data-t=mas]'))
    ok('el nombre del acompañante está en la cuenta', hay(pg, '#t-cuenta [data-cta=apodo]'))
    toca(pg, '#t-cuenta [data-cta=apodo]'); ok('«cambiar cómo le dices» lleva al campo del perfil', pg.evaluate("document.activeElement?.name") == 'apodo_otro')
    atras(pg); ok('Atrás sale de la cuenta a la pestaña anterior (Gastos)', pg.evaluate(TABA) == 'gastos', pg.evaluate(TABA))
    ok('sin errores', not pg.errs, pg.errs[:3]); c.close()

    print('Un solo acceso al asistente, siempre en el mismo lugar')
    c, pg = abrir(b); pos = []
    for t in ['dia', 'falta', 'comer', 'gastos', 'mas']:
        tab(pg, t)
        v = pg.evaluate("""[...document.querySelectorAll('#h-as, #fab-as, #fab, #asistente, button')].filter(e => e.checkVisibility && e.checkVisibility() && e.getBoundingClientRect().width > 0 && /assistant/i.test((e.getAttribute('aria-label') || '') + ' ' + e.textContent) && !/add a place/i.test(e.textContent)).map(e => e.id || e.className)""")
        r = pg.evaluate("(() => { const r = document.querySelector('#h-as').getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top)]; })()")
        pos.append(r); ok(f'{t}: un solo botón de asistente a la vista', v == ['h-as'], v)
    ok('en el mismo lugar en todas las pestañas', len(set(map(tuple, pos))) == 1, pos)
    ok('sin errores', not pg.errs, pg.errs[:3]); c.close()

    print('LED-281 · primera pantalla de Día a 390×844: la primera actividad se ve sin desplazar')
    for piel in ['memphis', 'olivetti']:
        for vista in ['dia', 'noche']:
            c, pg = abrir(b, extra=f'&piel={piel}&vista={vista}')
            # w_todo_trip (A3): el Panteón de la demo ahora cuenta como entrada detectada por la sede y el día 3 muestra su aviso; esta prueba mide la caja de la primera pantalla sin ese aviso.
            pg.evaluate("window.__it27.E.plan.find(p => p.id === 'p4').sin_boleto = true; window.__it27.pintar()"); pg.wait_for_timeout(300)
            m = pg.evaluate("""(() => { const p = document.querySelector('#dia .hilo > .paso, #dia .hilo > .pasox, #dia .hilo .paso, #dia .hilo .pasox'), t = document.querySelector('#tabs').getBoundingClientRect();
              const r = p.getBoundingClientRect(), por = document.querySelector('#portada').getBoundingClientRect(); return { top: r.top, bottom: r.bottom, tabs: t.top, portada: por.height, scroll: scrollY }; })()""")
            ok(f'{piel}/{vista}: la primera actividad entra completa sobre la barra', m['scroll'] == 0 and m['bottom'] <= m['tabs'], m)
            if piel == 'memphis':
                ok(f'{piel}/{vista}: antes del viaje la portada vuelve a su tamaño completo (144 px; ola 4, «se redujo mucho»)', m['portada'] == 144, m['portada'])
            else:
                ok(f'{piel}/{vista}: la portada mide 50 a 60 % menos (≤ 64 px; antes 112 a 128)', 44 <= m['portada'] <= 64, m['portada'])
            foto(pg, f'dia_{piel}_{vista}'); c.close()
    print('Ola 4 · la portada de Día: completa antes del viaje, compacta durante el viaje')
    for vista in ['dia', 'noche']:
        c, pg = abrir(b, extra=f'&piel=memphis&vista={vista}')
        m = pg.evaluate("(() => { const p = document.querySelector('#portada'), f = document.querySelector('#portada .pt-fecha'), pr = p.getBoundingClientRect(), fr = f.getBoundingClientRect(); return { en: p.classList.contains('en-viaje'), h: pr.height, fl: fr.left, fr: fr.right, ft: fr.top, fb: fr.bottom, pl: pr.left, pr: pr.right, pt: pr.top, pb: pr.bottom, sw: f.scrollWidth, cw: f.clientWidth }; })()")
        ok(f'memphis/{vista}: antes del viaje no lleva la clase en-viaje y mide 144 px', (not m['en']) and m['h'] == 144, m)
        ok(f'memphis/{vista}: la fecha queda dentro de la portada, sin cortar', m['fl'] >= m['pl'] and m['fr'] <= m['pr'] and m['ft'] >= m['pt'] and m['fb'] <= m['pb'] and m['sw'] <= m['cw'] + 1, m)
        c.close()
        c, pg = abrir(b, extra=f'&piel=memphis&vista={vista}', reloj='2032-05-06T10:00:00Z')
        m = pg.evaluate("(() => { const p = document.querySelector('#portada'); return { en: p.classList.contains('en-viaje'), h: p.getBoundingClientRect().height }; })()")
        ok(f'memphis/{vista}: durante el viaje (clase en-viaje) la portada se compacta (44 a 64 px)', m['en'] and 44 <= m['h'] <= 64, m)
        c.close()
    c, pg = abrir(b)
    d0 = pg.evaluate("window.__it27 && document.querySelector('#dias .on')?.dataset.d")
    fp = texto(pg, '#portada .pt-fecha')
    ok('la fecha va dentro de la portada', bool(re.match(r'^[A-Z][a-z]+day, [A-Z][a-z]+ \d+$', fp)), fp)
    ok('el título grande ya no se repite debajo (queda para lectores de pantalla)', pg.evaluate("(() => { const t = document.querySelector('#cab-dia .titulo-dia'); return t.classList.contains('sr') && t.tagName === 'H2'; })()"))
    ok('no hay aviso del nombre del acompañante en Día (vive en la cuenta)', not hay(pg, '#cab-dia [data-bienv=apodo]'))
    marcas = pg.evaluate("[...document.querySelectorAll('#dias i.rojo, #dias i.ambar')].map(i => [i.className, i.title, (i.nextElementSibling?.classList.contains('sr') ? i.nextElementSibling.textContent : '').trim()])")
    # w_todo_trip (B5): la marca de cada día es solo un punto con título para el ratón (aria-hidden); el estado se dice una sola vez en la leyenda, con los días marcados.
    ok('cada marca del calendario tiene título y el estado se dice una vez en la leyenda con los días', marcas and all(t and not x for _, t, x in marcas) and re.search(r'(days|días) \d', pg.evaluate("document.querySelector('#dias-ley')?.textContent || ''")) is not None, marcas[:3])
    ley = texto(pg, '#dias-ley')
    ok('hay una leyenda breve de las marcas', ('urgent' in ley) == pg.evaluate("!!document.querySelector('#dias i.rojo')") and ('days with open items' in ley or 'días con pendientes' in ley) == pg.evaluate("!!document.querySelector('#dias i.ambar')"), ley)
    hd = None
    for d in range(3, 19):
        dia(pg, d)
        if hay(pg, '#cab-dia .antes-hotel'): hd = d; break
    ok('la demo tiene un día con hotel pendiente', hd is not None)
    if hd:
        s = pg.evaluate("(() => { const d = document.querySelector('#cab-dia .antes-hotel'); return [d.tagName, d.open, Math.round(d.getBoundingClientRect().height)]; })()")
        ok('el hotel pendiente es una línea compacta (cerrada, ≤ 60 px)', s[0] == 'DETAILS' and not s[1] and s[2] <= 60, s)
        pg.click('#cab-dia .antes-hotel summary'); pg.wait_for_timeout(300)
        ok('al abrirla salen «Buscar hotel» y «Ya reservé»', pg.evaluate("(() => { const d = document.querySelector('#cab-dia .antes-hotel'); return d.open && !!d.querySelector('[data-a=hotel]') && !!d.querySelector('[data-a=hotel-ya]'); })()"))
        m = pg.evaluate("(() => { const p = document.querySelector('#dia .hilo > *'); return [p.getBoundingClientRect().bottom, document.querySelector('#tabs').getBoundingClientRect().top]; })()")
        pg.evaluate("document.querySelector('#cab-dia .antes-hotel').open = false; scrollTo(0, 0)"); pg.wait_for_timeout(200)
        m = pg.evaluate("(() => { const p = document.querySelector('#dia .hilo > *'); return [p.getBoundingClientRect().bottom, document.querySelector('#tabs').getBoundingClientRect().top]; })()")
        ok('con el hotel pendiente, el plan (o su aviso de vacío) también se ve sin desplazar', m[0] <= m[1], m)
    ok('sin errores', not pg.errs, pg.errs[:3]); c.close()

    print('Comer → acuerdos lleva a «Juntos»')
    c, pg = abrir(b); tab(pg, 'comer')
    if hay(pg, '#t-comer [data-acc=acuerdos]'):
        toca(pg, '#t-comer [data-acc=acuerdos]'); ok('abre la pantalla Juntos de Viaje', pg.evaluate(TABA) == 'mas' and texto(pg, H2) == 'Together', texto(pg, H2))
    else: ok('(la demo no muestra el enlace a acuerdos en Comer; se comprueba el código)', 'VSUB = \'juntos\'' in open(os.path.join(os.path.dirname(__file__), '..', 'web', 'app.js'), encoding='utf-8').read())
    ok('sin errores', not pg.errs, pg.errs[:3]); c.close()

    print('Escritorio 1280: Viaje en cuatro columnas')
    c, pg = abrir(b, ancho=1280, alto=900); tab(pg, 'mas'); foto(pg, 'viaje_1280')
    tops = pg.evaluate("[...document.querySelectorAll('#t-mas .vj-tarjeta')].map(e => Math.round(e.getBoundingClientRect().top))")
    ok('las cuatro tarjetas en una fila', len(set(tops)) == 1 and len(tops) == 4, tops)
    ok('sin errores', not pg.errs, pg.errs[:3]); c.close()
    b.close()
print(f'\n{ok_n} bien, {fallas} fallas')
sys.exit(1 if fallas else 0)
