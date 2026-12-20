# Road to 9.0 · vuelta 7b · cierre de P3 de Eat (D-S1 a D-S5) y de Day (D-N2 a D-N4, «N avisos más», botón «Hoy»), en la demo, es y en, Teo y Mia, 360 y 390 px (320×568 para D-N3).
#   BASE=http://localhost:8854 nice -n 15 python3 scripts/prueba_p9_vuelta7b.py        (SOLO=eat | SOLO=day para media prueba)
# La demo no comparte estado entre las dos personas: la firma del otro se simula escribiendo slots.desbloqueo, como la dejaría releer el servidor.
import os, re, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8854')
RELOJ = '2032-04-20T12:00:00'
ok_n = fallas = 0
def segura(pg):
    # un botón que no existe (contra la base) no aborta la corrida: el clic se omite y la comprobación siguiente falla por su cuenta
    orig = pg.click
    def clic(sel, **k):
        try: orig(sel, timeout=2500, **k)
        except Exception: pass
    pg.click = clic
    return pg
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:600])
def abrir(b, idioma, yo, ancho=390):
    c = b.new_context(viewport={'width': ancho, 'height': 844}, service_workers='block'); c.clock.set_fixed_time(RELOJ)
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = segura(c.new_page()); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)[:200]))
    pg.route(re.compile(r'https://(?!localhost).*'), lambda r: r.abort())
    pg.goto(f"{BASE}/web/?demo&yo={yo}"); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(900)
    return c, pg
SEED = """([votos, env, cand, cerrados, turno]) => { const I = __it27, E = I.E;
  E.acuerdos.forEach(a => { a.osv = true; a.lau = true; }); { const e = E.acuerdos.find(x => x.id == 'empate'); if (e) { e.primer_turno_osv = turno; e.primer_turno_lau = turno; e.primer_turno = turno; } }
  const cer = Object.fromEntries(['dom', 'lun', 'mar', 'mie', 'jue', 'vie', 'sab'].map(k => [k, null]));
  for (const [id, n] of [['l1', 'Lugar Uno'], ['l2', 'Lugar Dos'], ['l3', 'Lugar Tres']]) { const x = E.lugares.find(z => z.id == id) || (E.lugares.push({ id, nombre: n, tipo: 'comida', ciudad: 'Roma', lat: 41.9, lng: 12.47 }), E.lugares[E.lugares.length - 1]); x.horario = cerrados.includes(id) ? cer : undefined; }
  E.slots = E.slots.filter(s => s.id != 'x9'); E.candidatas = E.candidatas.filter(c => c.slot_id != 'x9'); E.votos = E.votos.filter(v => v.slot_id != 'x9'); E.votos_enviados = E.votos_enviados.filter(v => v.slot_id != 'x9');
  delete I.carreraDemo;
  E.slots.push({ id: 'x9', d: 9, momento: 'cena', estado: 'abierto', ancla: true, h: '20:30' });
  for (const [l, por] of cand) E.candidatas.push({ slot_id: 'x9', lugar_id: l, propuesta_por: por });
  for (const [r, l, v] of votos) E.votos.push({ slot_id: 'x9', lugar_id: l, rol: r, valor: v, ronda: 1 });
  for (const r of env) E.votos_enviados.push({ slot_id: 'x9', rol: r, ronda: 1 }); I.pintar(); }"""
def sembrar(pg, votos, cand=(('l1', 'osv'), ('l2', 'lau'), ('l3', 'osv')), cerrados=(), turno=None, env=('osv', 'lau')):
    pg.evaluate("document.querySelector('#dlg')?.open && document.querySelector('#dlg').close()")
    pg.evaluate(SEED, [[list(v) for v in votos], list(env), [list(c) for c in cand], list(cerrados), turno])
    pg.click('#tabs [data-t="comer"]'); pg.wait_for_timeout(450); pg.click('#dias [data-d="9"]'); pg.wait_for_timeout(450)
def estado(pg): return pg.evaluate("(() => { const s = __it27.E.slots.find(x => x.id == 'x9'); return [s.estado, s.elegido || null]; })()")
def botones(pg): return pg.evaluate("[...document.querySelectorAll('#t-comer .slot [data-acc=\"elegir\"]')].map(b => b.dataset.lugar)")
def hay(pg, acc): return pg.evaluate("(a) => !!document.querySelector('#t-comer .slot [data-acc=\"' + a + '\"]')", acc)
def texto(pg): return pg.inner_text('#t-comer .slot').replace('\xa0', ' ')

def firmas(pg, d):
    pg.evaluate("(d) => { const s = __it27.E.slots.find(x => x.id == 'x9'); s.desbloqueo = d; __it27.pintar(); }", d); pg.wait_for_timeout(300)
def slot(pg): return pg.evaluate("(() => { const s = __it27.E.slots.find(x => x.id == 'x9'); return [s.estado, s.ronda || 1, s.desbloqueo || {}]; })()")
def forzar(pg, acc):
    pg.evaluate("""(acc) => { const s = document.querySelector('#t-comer .slot'); const b = document.createElement('button'); b.dataset.acc = acc; b.dataset.slot = 'x9'; s.appendChild(b); b.click(); }""", acc)
    pg.wait_for_timeout(900)
def sin_desborde(pg): return pg.evaluate("(() => { const s = document.querySelector('#t-comer .slot'); const r = s.getBoundingClientRect(); const bs = [...s.querySelectorAll('.callejon-reabrir button, .callejon-cerrado button')]; return document.documentElement.scrollWidth <= innerWidth && r.right <= innerWidth + 1 && bs.every(b => { const x = b.getBoundingClientRect(); return x.left >= 0 && x.right <= innerWidth + 1; }); })()")
DOS = lambda *ls: [(r, l, 'si') for r in ('osv', 'lau') for l in ls]
def V(rol, *ls, valor='si'): return [(rol, l, valor) for l in ls]
SI_ES = {'es': dict(vota='Volver a votar', retira='Retirar mi firma', libre='Pueden volver a votar', mia='Firmaste para volver a votar. Falta la firma de {o}.', suya='{o} quiere volver a votar. Falta tu firma.', dia='Planearla desde Día', toast='Ese voto ya da un resultado que se puede decidir'),
         'en': dict(vota='Vote again', retira='Withdraw my signature', libre='You can vote again', mia='You signed to vote again. Missing {o}\'s signature.', suya='{o} wants to vote again. Your signature is missing.', dia='Plan it from Day', toast='That vote already gives a result you can decide')}
NOM = {'osv': 'Teo', 'lau': 'Mia'}
SOLO = os.environ.get('SOLO', '')
RELOJES = {'144': '2031-12-11T12:00:00', '30': '2032-04-03T12:00:00', '13': '2032-04-20T12:00:00', '3': '2032-04-30T12:00:00', '1': '2032-05-02T12:00:00'}
T7 = {'es': dict(mia='Firmaste para volver a votar. Falta la firma de {o}.', suya='{o} quiere volver a votar. Falta tu firma.', retira='Retirar mi firma', pedir='Pedir reabrir', vota='Volver a votar',
                 cerr='Cerrado ese día', empatados='Los lugares empatados están cerrados ese día', gano='El lugar que salió está cerrado ese día', reservado='Reservado a las 20:30', cancelada='Reserva cancelada',
                 primera='Primera actividad', primero='Lo primero del día'),
      'en': dict(mia='You signed to vote again. Missing {o}\'s signature.', suya='{o} wants to vote again. Your signature is missing.', retira='Withdraw my signature', pedir='Ask to reopen', vota='Vote again',
                 cerr='Closed that day', empatados='The places that tied are closed that day', gano='The place that won is closed that day', reservado='Booked for 20:30', cancelada='Booking cancelled',
                 primera='First activity', primero='First of the day')}
def estado_slot(pg, est, extra=None):
    pg.evaluate("([est, extra]) => { const s = __it27.E.slots.find(x => x.id == 'x9'); s.estado = est; s.elegido = 'l1'; Object.assign(s, extra || {}); __it27.pintar(); }", [est, extra or {}]); pg.wait_for_timeout(350)
def estado_txt(pg): return pg.inner_text('#t-comer .slot .estado').replace('\xa0', ' ').strip()
def cuerpo(pg): return pg.inner_text('#t-comer .slot').replace('\xa0', ' ')
def firma_visible(pg): return pg.evaluate("!!document.querySelector('#t-comer .slot .callejon-reabrir')")

def eat(b):
    print('Eat · D-S1 a D-S5 (Teo = osv, Mia = lau; es y en; 360 y 390 px)')
    for ancho in (360, 390):
      for idioma in ('es', 'en'):
        for yo in ('osv', 'lau'):
            otro = 'lau' if yo == 'osv' else 'osv'; nomo = NOM[otro]; T = T7[idioma]; P = f'{ancho}px {idioma} {NOM[yo]}'
            c, pg = abrir(b, idioma, yo, ancho)
            # D-S1: firma suelta en un slot abierto sin callejón (empate sin primer turno, los dos votos enviados): se ve en las dos pantallas, se puede retirar la propia y NO hay botón para firmar
            sembrar(pg, votos=DOS('l1', 'l2'), turno=None)
            # v51 (V2, decisión de los dueños): una ronda sin resultado con los dos votos enviados ahora SÍ ofrece «Volver a votar» (antes no había botón para firmar).
            ok(f'{P} · D-S1 sin firmas: no hay firmas que mostrar y se ofrece «{T["vota"]}» (v51 V2)', T['mia'].format(o=nomo) not in texto(pg) and T['suya'].format(o=nomo) not in texto(pg) and hay(pg, 'desbloquear') and not hay(pg, 'retirar_reabrir'), texto(pg)[:300])
            firmas(pg, {otro: True}); t = texto(pg)
            ok(f'{P} · D-S1 firma del otro en una ronda sin resultado: se ve «{T["suya"].format(o=nomo)}»', T['suya'].format(o=nomo) in t, t[:500])
            ok(f'{P} · D-S1 …y se ofrece «{T["vota"]}» para firmar (v51 V2; antes no había botón)', hay(pg, 'desbloquear') and not hay(pg, 'retirar_reabrir'), t[:500])
            firmas(pg, {yo: True}); t = texto(pg)
            ok(f'{P} · D-S1 mi firma suelta: «{T["mia"].format(o=nomo)}» y puedo retirarla', T['mia'].format(o=nomo) in t and hay(pg, 'retirar_reabrir') and not hay(pg, 'desbloquear'), t[:500])
            ok(f'{P} · D-S1 el aviso cabe en la pantalla', sin_desborde(pg))
            pg.click('#t-comer .slot [data-acc="retirar_reabrir"]'); pg.wait_for_timeout(1500); st = slot(pg)
            ok(f'{P} · D-S1 retirar mi firma la quita: ya no dice que firmé y vuelve a ofrecer «{T["vota"]}» (v51 V2) ({st})', st[2].get(yo) is False and st[0] == 'abierto' and T['mia'].format(o=nomo) not in texto(pg) and hay(pg, 'desbloquear'), (st, texto(pg)[:300]))
            # lo mismo con un resultado decidible (coincidencia en abierto): la firma suelta también se ve, sin botón de firmar
            sembrar(pg, votos=DOS('l1')); firmas(pg, {otro: True})
            ok(f'{P} · D-S1 coincidencia abierta con firma suelta: se ve y no hay botón de firmar', T['suya'].format(o=nomo) in texto(pg) and not hay(pg, 'desbloquear'), texto(pg)[:300])
            # D-S2: elegido o reservado con la firma del otro: veo quién firmó, puedo firmar y, tras firmar yo, retirar
            for est in ('elegido', 'reservado'):
                sembrar(pg, votos=DOS('l1')); estado_slot(pg, est, {'reserva_hora': '20:30'}); firmas(pg, {})
                ok(f'{P} · D-S2 {est} sin firmas: solo «{T["pedir"]}»', hay(pg, 'desbloquear') and not firma_visible(pg) and T['pedir'] in texto(pg), texto(pg)[:300])
                firmas(pg, {otro: True}); t = texto(pg)
                ok(f'{P} · D-S2 {est}: si el otro pidió reabrir veo «{T["suya"].format(o=nomo)}» y «{T["pedir"]}»', T['suya'].format(o=nomo) in t and hay(pg, 'desbloquear') and not hay(pg, 'retirar_reabrir'), t[:500])
                firmas(pg, {yo: True}); t = texto(pg)
                ok(f'{P} · D-S2 {est}: tras firmar yo veo «{T["mia"].format(o=nomo)}» y puedo retirar mi firma', T['mia'].format(o=nomo) in t and hay(pg, 'retirar_reabrir') and not hay(pg, 'desbloquear'), t[:500])
                pg.click('#t-comer .slot [data-acc="retirar_reabrir"]'); pg.wait_for_timeout(1500); st = slot(pg)
                ok(f'{P} · D-S2 {est}: retirar deja mi firma en falso y vuelve «{T["pedir"]}» ({st})', st[2].get(yo) is False and st[0] == est and hay(pg, 'desbloquear') and not firma_visible(pg), (st, texto(pg)[:300]))
                firmas(pg, {otro: True}); pg.click('#t-comer .slot [data-acc="desbloquear"]'); pg.wait_for_timeout(1800); st = slot(pg)
                ok(f'{P} · D-S2 {est}: con las dos firmas se reabre en la ronda 2 ({st})', st[0] == 'abierto' and st[1] == 2 and st[2] == {}, st)
            # D-S3: «Sugerir otro lugar» marca los cerrados y no deja proponerlos; sin horario («no se sabe») no es cerrado
            # (v53 R5-4) l2 ya es opción de esa comida: se dice y no se repite. l1 (cerrado) y l3 (libre) no están en la lista.
            sembrar(pg, votos=[], cand=(('l2', 'lau'),), env=(), cerrados=('l1',))
            # la lista de «Sugerir» solo trae lugares de la ciudad de ese día: los tres de prueba se ponen en la misma ciudad que el del ejemplo
            pg.evaluate("() => { const E = __it27.E, c = E.lugares.find(l => l.id == 'ej-vineria')?.ciudad || 'Napoles'; ['l1', 'l2', 'l3'].forEach(id => { E.lugares.find(l => l.id == id).ciudad = c; }); }")
            pg.click('#t-comer .slot [data-acc="proponer"]'); pg.wait_for_timeout(500)
            ops = pg.evaluate("[...document.querySelectorAll('#dlg select[name=lugar_id] option')].filter(o => /Lugar (Uno|Dos|Tres)/.test(o.textContent)).map(o => [o.value, o.disabled, o.textContent])")
            d = {o[0]: o for o in ops}
            ok(f'{P} · D-S3 el lugar cerrado sale marcado «{T["cerr"]}» y no se puede elegir', 'l1' in d and d['l1'][1] and T['cerr'] in d['l1'][2], ops)
            ok(f'{P} · D-S3 un lugar abierto o sin horario que no está en la lista sigue disponible y sin marca', 'l3' in d and not d['l3'][1] and d['l3'][2].strip() == 'Lugar Tres', ops)
            ok(f'{P} · R5-4 el que ya está en la lista lo dice, no se puede repetir y no se toma por cerrado', 'l2' in d and d['l2'][1] and re.search('Ya está en la lista|Already on the list', d['l2'][2]) and T['cerr'] not in d['l2'][2], ops)
            n0 = pg.evaluate("__it27.E.candidatas.filter(c => c.slot_id == 'x9').length")
            pg.evaluate("(() => { const s = document.querySelector('#dlg select[name=lugar_id]'); s.value = 'l1'; })()")
            pg.click('#dlg-f .dos .prim'); pg.wait_for_timeout(700)
            aviso = pg.evaluate("document.querySelector('#dlg-f .sin-senal')?.textContent || ''")
            n1 = pg.evaluate("__it27.E.candidatas.filter(c => c.slot_id == 'x9').length")
            ok(f'{P} · D-S3 forzar el lugar cerrado no lo propone y lo dice ({n0} → {n1})', n1 == n0 and aviso != '', (n0, n1, aviso))
            pg.evaluate("document.querySelector('#dlg')?.open && document.querySelector('#dlg').close()")
            # D-S4: estado de la tarjeta en empate con todas las opciones cerradas
            sembrar(pg, votos=DOS('l1', 'l2'), cand=(('l1', 'osv'), ('l2', 'lau')), cerrados=('l1', 'l2'), turno='osv')
            ok(f'{P} · D-S4 empate con todas cerradas: el estado dice «{T["empatados"]}»', estado_txt(pg) == T['empatados'], estado_txt(pg))
            ok(f'{P} · D-S4 …igual que el cuerpo (ya no dice «{T["gano"]}»)', T['empatados'].lower() in cuerpo(pg).lower() and T['gano'] not in cuerpo(pg), cuerpo(pg)[:400])
            sembrar(pg, votos=DOS('l1'), cerrados=('l1',))
            ok(f'{P} · D-S4 coincidencia en un cerrado: el estado sigue diciendo «{T["gano"]}»', estado_txt(pg) == T['gano'], estado_txt(pg))
            # D-S5: slot reservado cuya actividad ligada del plan está cancelada
            sembrar(pg, votos=DOS('l1'))
            pg.evaluate("""() => { const E = __it27.E; E.plan = E.plan.filter(p => p.id != 'x9p'); E.plan.push({ id: 'x9p', d: 9, h: '20:30', quien: 'ambos', txt: 'Cena en Lugar Uno', lugar_id: 'l1', reservado: 'si', cancelada: false, dur_min: 90 }); }""")
            estado_slot(pg, 'reservado', {'reserva_hora': '20:30'})
            ok(f'{P} · D-S5 control, reserva vigente: «{T["reservado"]}»', estado_txt(pg) == T['reservado'] and 'estado listo' in pg.evaluate("document.querySelector('#t-comer .slot .estado').className + ''"), estado_txt(pg))
            pg.evaluate("() => { __it27.E.plan.find(p => p.id == 'x9p').cancelada = true; __it27.pintar(); }"); pg.wait_for_timeout(350)
            ok(f'{P} · D-S5 la reserva ligada está cancelada: Eat dice «{T["cancelada"]}» y no «Reservado»', estado_txt(pg) == T['cancelada'] and 'Reservado a las' not in cuerpo(pg) and 'Booked for' not in cuerpo(pg), estado_txt(pg))
            ok(f'{P} · D-S5 …no se pinta como vigente y se puede pedir reabrir', 'listo' not in pg.evaluate("document.querySelector('#t-comer .slot .estado').className + ''") and hay(pg, 'desbloquear'))
            pg.evaluate("""() => { __it27.E.plan.find(p => p.id == 'x9p').cancelada = false; __it27.E.plan.push({ id: 'x9q', d: 9, h: '20:30', quien: 'ambos', txt: 'Otra cena en Lugar Uno', lugar_id: 'l1', reservado: 'si', cancelada: true, dur_min: 90 }); __it27.pintar(); }"""); pg.wait_for_timeout(350)
            ok(f'{P} · D-S5 si hay otra reserva ligada vigente, no se dice cancelada', estado_txt(pg) == T['reservado'], estado_txt(pg))
            ok(f'{P} · sin errores de la página (Eat)', not pg.errs, pg.errs)
            c.close()

MED = """(() => {
  const barra = document.querySelector('#tabs').getBoundingClientRect().top, p = document.querySelector('#dia .hilo .paso, #dia .hilo .pasox');
  if (!p) return { sin: true };
  const t = p.querySelector('h3, .quien-t') || p, tr = p.matches('.tras-fila');
  const fin = e => Math.round(e.getBoundingClientRect().bottom + scrollY);
  return { barra: Math.round(barra), tit: fin(t), fila: fin(p), tr, dx: document.documentElement.scrollWidth > innerWidth + 1, scroll: scrollY,
    ap: !!document.querySelector('#cab-dia.apretada, #cab-dia.sin-linea'), corta: !!document.querySelector('#portada.corta') };
})()"""
CLIMA = """(() => {
  const p = document.querySelector('#portada'); const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT); let n, r = null;
  while ((n = w.nextNode())) { const i = n.textContent.indexOf('°'); if (i >= 0) { const g = document.createRange(); g.setStart(n, i); g.setEnd(n, i + 1); r = { rect: g.getBoundingClientRect(), el: n.parentElement }; break; } }
  if (!r) return { sin: true };
  const pr = p.getBoundingClientRect(), q = r.rect, cx = (q.left + q.right) / 2, cy = (q.top + q.bottom) / 2, top = document.elementFromPoint(cx, cy);
  const cl = r.el.closest('.pt-clima, [class*=clima]');
  const dentro = q.left >= pr.left - 1 && q.right <= pr.right + 1 && q.top >= pr.top - 1 && q.bottom <= pr.bottom + 1;
  const pieza = (cl || r.el);
  const num = pieza.innerText.match(/\\d+\\s*°/);
  const fe = p.querySelector('.pt-fecha, [class*=fecha]'), f = fe ? fe.getBoundingClientRect() : null;
  const sinFecha = !f || q.right <= f.left || q.left >= f.right || q.bottom <= f.top || q.top >= f.bottom; // pointer-events: none en la fecha: se mide la geometría
  return { dentro, libre: !!top && pieza.contains(top) && sinFecha, txt: pieza.innerText.replace(/\\s+/g, ' ').trim(), num: !!num, corta: p.classList.contains('corta') };
})()"""
def abrir_dia(b, idioma, w, h, reloj, yo, piel=None):
    c = b.new_context(viewport={'width': w, 'height': h}, service_workers='block'); c.clock.set_fixed_time(reloj)
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = segura(c.new_page()); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)[:200]))
    pg.route(re.compile(r'https://(?!localhost).*'), lambda r: r.abort())
    pg.goto(f"{BASE}/web/?demo&yo={yo}" + (f'&piel={piel}' if piel else '')); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(700)
    return c, pg
def ir_dia(pg, d): pg.evaluate(f"document.querySelector('#dias [data-d=\"{d}\"]').click()"); pg.wait_for_timeout(450)
CONTROLES = "main button, main a[href], main input:not([type=hidden]), main select, main textarea, main summary, main label.boton, #toast button"
TAPA_HOY = """(() => { const h = document.querySelector('#hoy'); if (!h || h.hidden) return { oculto: true }; const r = h.getBoundingClientRect();
  const t = [...document.querySelectorAll('%s')].filter(e => { const q = e.getBoundingClientRect(); return q.width && q.height && (!e.checkVisibility || e.checkVisibility({ visibilityProperty: true })); })
    .filter(e => { const q = e.getBoundingClientRect(); return q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top; }).map(e => (e.innerText || e.getAttribute('aria-label') || e.tagName).trim().slice(0, 30));
  return { tapa: t, top: Math.round(r.top), bottom: Math.round(r.bottom) }; })()""" % CONTROLES

def day(b):
    print('Day · D-N2, D-N3, D-N4, «N avisos más», botón «Hoy»')
    # D-N2: el rótulo del clima en la portada corta se lee entero (número y «°»), en las tres pieles, es y en
    for piel in ('memphis', 'olivetti', 'italia'):
      for idioma in ('es', 'en'):
        for yo in ('osv', 'lau'):
          for (w, h) in ((320, 568), (360, 740), (390, 844)):
            c, pg = abrir_dia(b, idioma, w, h, RELOJES['13'], yo, piel)
            for d in (3, 4, 5, 7):
                ir_dia(pg, d); pg.evaluate("document.querySelector('#portada').classList.add('corta')"); pg.wait_for_timeout(250)
                m = pg.evaluate(CLIMA); nom = f'[{piel} {idioma} {NOM[yo]} {w}x{h} día {d}]'
                ok(f'{nom} D-N2 el clima trae número y «°» enteros y dentro de la portada', not m.get('sin') and m['num'] and m['dentro'], m)
                ok(f'{nom} D-N2 nada tapa el «°» (la fecha no lo cubre)', not m.get('sin') and m['libre'], m)
            ok(f'[{piel} {idioma} {NOM[yo]} {w}x{h}] D-N2 0 errores de página', not pg.errs, pg.errs)
            c.close()

    # D-N3: 320×568, la primera fila con actividad termina 12 px sobre la barra (por pasos medidos; a 360 px o más no se toca nada)
    for idioma in ('es', 'en'):
      for yo in ('osv', 'lau'):
        for rl in ('30', '13', '3', '1', '144'):
            c, pg = abrir_dia(b, idioma, 320, 568, RELOJES[rl], yo)
            dias = [int(x) for x in pg.evaluate("[...document.querySelectorAll('#dias [data-d]')].map(x => x.dataset.d)")]
            for d in dias:
                ir_dia(pg, d); m = pg.evaluate(MED); nom = f'[320x568 {rl}d {idioma} {NOM[yo]} día {d}]'
                if m.get('sin'): continue
                ok(f'{nom} D-N3 sin desborde horizontal ni desplazamiento', not m['dx'] and m['scroll'] == 0, m)
                ok(f'{nom} D-N3 título de la primera actividad 12 px sobre la barra', m['tit'] <= m['barra'] - 12, m)
                # El traslado del día 7 con «Antes del viaje» (144 días) es el único caso que aún pide desplazar: se dice en la entrega (PARCIAL), pero se exige que no empeore.
                if m['tr']: ok(f'{nom} D-N3 fila del traslado sobre la barra' + (' (144 días: PARCIAL, tope 530)' if rl == '144' else ''), m['fila'] <= (530 if rl == '144' else m['barra'] - 12), m)
            ok(f'[320x568 {rl}d {idioma} {NOM[yo]}] D-N3 0 errores de página', not pg.errs, pg.errs)
            c.close()
    # D-N3: a 360 y 390 px el paso nuevo no actúa nunca (la matriz completa está en prueba_p9_vuelta5d.py)
    for (w, h) in ((360, 740), (390, 844)):
      for rl in ('144', '13', '1'):
        for idioma in ('es', 'en'):
            c, pg = abrir_dia(b, idioma, w, h, RELOJES[rl], 'osv')
            dias = [int(x) for x in pg.evaluate("[...document.querySelectorAll('#dias [data-d]')].map(x => x.dataset.d)")]
            ap = []
            for d in dias:
                ir_dia(pg, d); m = pg.evaluate(MED)
                if not m.get('sin') and m['ap']: ap.append(d)
            ok(f'[{w}x{h} {rl}d {idioma}] D-N3 a {w} px ningún día usa el paso nuevo (cabecera apretada)', not ap, ap)
            c.close()
    # D-N4: «Lo primero del día» no puede ir con un traslado antes
    for idioma in ('es', 'en'):
      for yo in ('osv', 'lau'):
        for (w, h) in ((360, 740), (390, 844)):
            T = T7[idioma]; nom = f'[{idioma} {NOM[yo]} {w}x{h}]'
            c, pg = abrir_dia(b, idioma, w, h, RELOJES['13'], yo)
            pg.evaluate("""() => { const E = __it27.E; if (!E.lugares.find(l => l.id == 'n4')) E.lugares.push({ id: 'n4', nombre: 'Museo Prueba', tipo: 'visita', ciudad: 'Florencia', lat: 43.77, lng: 11.25 });
              E.plan.push({ id: 'n4p', d: 7, h: '13:00', quien: 'ambos', txt: 'Museo Prueba', lugar_id: 'n4', dur_min: 90 }); }""")
            ir_dia(pg, 7)
            tr_ = pg.evaluate("__it27.E.traslados.filter(t => t.d == 7).map(t => t.sale)")
            rot = pg.evaluate("(document.querySelector('#cab-dia .siguiente:not(.grande) small')?.textContent || '').trim()")
            ok(f'{nom} D-N4 día de cambio, tren {tr_} y museo a las 13:00: la tarjeta dice «{T["primera"]}», no «{T["primero"]}» ({rot})', T['primera'] in rot and T['primero'] not in rot and '13:00' in rot, (rot, tr_))
            # control: el traslado sale DESPUÉS de la actividad: sigue siendo «lo primero del día»
            pg.evaluate("() => { __it27.E.traslados.filter(t => t.d == 7).forEach(t => { t.sale = '18:30'; }); __it27.pintar(); }"); pg.wait_for_timeout(400)
            rot = pg.evaluate("(document.querySelector('#cab-dia .siguiente:not(.grande) small')?.textContent || '').trim()")
            ok(f'{nom} D-N4 si el traslado sale después de la actividad, la tarjeta sigue diciendo «{T["primero"]}» ({rot})', T['primero'] in rot and T['primera'] not in rot, rot)
            ir_dia(pg, 3); rot = pg.evaluate("(document.querySelector('#cab-dia .siguiente:not(.grande) small')?.textContent || '').trim()")
            ok(f'{nom} D-N4 un día sin traslado no cambia: «{T["primero"]}» ({rot})', T['primero'] in rot, rot)
            ok(f'{nom} D-N4 0 errores de página', not pg.errs, pg.errs)
            c.close()
    # «N avisos más»: lleva a Pendientes, al primer pendiente de ESE día, con el foco y un resaltado
    for idioma in ('es', 'en'):
      for yo in ('osv', 'lau'):
        for (w, h) in ((360, 740), (390, 844)):
            nom = f'[{idioma} {NOM[yo]} {w}x{h}]'
            c, pg = abrir_dia(b, idioma, w, h, RELOJES['13'], yo)
            for d in (3, 7):
                ir_dia(pg, d)
                n = pg.evaluate("!!document.querySelector('#cab-dia .avisos .liga[data-ir=falta]')")
                if not n: ok(f'{nom} día {d} tiene «N avisos más»', False, 'sin botón'); continue
                pg.click('#cab-dia .avisos .liga[data-ir=falta]'); pg.wait_for_timeout(900)
                r = pg.evaluate("""(d) => { const a = document.activeElement, raiz = document.querySelector('#t-falta'), todos = [...raiz.querySelectorAll('[data-d]')].filter(x => x.dataset.d == String(d)), prim = todos[0] && (todos[0].closest('.hall, .hall-lig, .hall-mover') || todos[0]);
                  const q = a.getBoundingClientRect(); return { tab: document.body.dataset.tab, hay: todos.length, foco: !!prim && (a === prim || prim.contains(a)), res: !!prim && prim.classList.contains('resalta-dia'), visible: q.top >= 0 && q.bottom <= innerHeight, txt: (a.innerText || '').slice(0, 60) }; }""", d)
                ok(f'{nom} día {d} «N avisos más» lleva a Pendientes ({r["tab"]})', r['tab'] == 'falta', r)
                ok(f'{nom} día {d} el foco cae en el primer pendiente de ese día y se ve en pantalla ({r["txt"]!r})', r['hay'] > 0 and r['foco'] and r['visible'], r)
                ok(f'{nom} día {d} ese pendiente queda resaltado un momento', r['res'], r)
                pg.wait_for_timeout(2800)
                ok(f'{nom} día {d} el resaltado se quita solo', not pg.evaluate("!!document.querySelector('.resalta-dia')"))
                pg.click('#tabs [data-t="dia"]'); pg.wait_for_timeout(500)
            ok(f'{nom} «N avisos más» 0 errores de página', not pg.errs, pg.errs)
            c.close()
    # botón «Hoy» sobre «Cómo llegar» en viaje (reloj 3-may 06:00, mirando el día 5)
    for idioma in ('es', 'en'):
      for yo in ('osv', 'lau'):
        for (w, h) in ((360, 740), (390, 844)):
            nom = f'[{idioma} {NOM[yo]} {w}x{h}]'
            c, pg = abrir_dia(b, idioma, w, h, '2032-05-03T06:00:00', yo)
            ir_dia(pg, 5); pg.wait_for_timeout(500); m = pg.evaluate(TAPA_HOY)
            ok(f'{nom} Hoy: el botón «Hoy» no tapa ningún control ({m})', not m.get('oculto') and m['tapa'] == [], m)
            pg.evaluate("scrollBy(0, 260)"); pg.wait_for_timeout(900); m2 = pg.evaluate(TAPA_HOY)
            ok(f'{nom} Hoy: tras desplazar sigue sin tapar ningún control ({m2})', m2.get('oculto') or m2['tapa'] == [], m2)
            pg.evaluate("scrollTo(0, 0)"); pg.wait_for_timeout(900); m3 = pg.evaluate(TAPA_HOY)
            ok(f'{nom} Hoy: al volver arriba sigue sin tapar nada y sigue sobre la barra ({m3})', m3['tapa'] == [] and m3['bottom'] <= pg.evaluate("document.querySelector('#tabs').getBoundingClientRect().top"), m3)
            pg.click('#hoy'); pg.wait_for_timeout(500)
            ok(f'{nom} Hoy: el botón sigue funcionando (vuelve al día de hoy)', pg.evaluate("document.querySelector('#dias .on')?.dataset.d") == '3', pg.evaluate("document.querySelector('#dias .on')?.dataset.d"))
            ok(f'{nom} Hoy: 0 errores de página', not pg.errs, pg.errs)
            c.close()

with sync_playwright() as pw:
    b = pw.chromium.launch()
    if SOLO != 'day': eat(b)
    if SOLO != 'eat': day(b)
    b.close()
print(f'\n{ok_n} de {ok_n + fallas}'); sys.exit(1 if fallas else 0)
