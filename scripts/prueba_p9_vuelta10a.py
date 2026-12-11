# Road to 9.0 · vuelta 10a · P3 de Day y Eat, en la demo, es y en, Teo y Mia.
#   BASE=http://localhost:8866 nice -n 15 python3 scripts/prueba_p9_vuelta10a.py        (SOLO=s7|s6|n5|n6|n8|n7 para una parte)
#  D-S7  la fila derivada de una votación de comida en Día dice lo mismo que Eat, Trip y Pendientes (sin reserva, reservada, cancelada, cancelada con otra vigente)
#  D-S6  «Retirar mi firma» funciona también con resultado decidible, y el rechazo de pedir volver a votar sale en el idioma de la interfaz
#  D-N5  aviso compacto de encime: nombres acortados con el completo en aria-label, aire vertical, «para ti»
#  D-N6  la fecha de la portada se lee entera (abreviatura propia, sin puntos suspensivos) a 320, 360 y 390 px en las tres pieles
#  D-N8  zoom al 200 % (180 a 195 px): placa de la fecha visible, clima entero, «Editar» sin encimar el título
#  D-N7  el botón «Hoy» nunca tapa un control (posiciones de desplazamiento que lo tapaban)
import os, re, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8866')
SOLO = os.environ.get('SOLO', '')
RELOJ = '2032-04-20T12:00:00'
RELOJES = {'144': '2031-12-11T12:00:00', '13': '2032-04-20T12:00:00', 'v2': '2032-05-05T11:00:00', 'v3': '2032-05-12T19:00:00'}
NOM = {'osv': 'Teo', 'lau': 'Mia'}
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:500])
def abrir(b, idioma, yo, ancho=390, alto=844, reloj=RELOJ, piel=None):
    c = b.new_context(viewport={'width': ancho, 'height': alto}, service_workers='block'); c.clock.set_fixed_time(reloj)
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)[:200]))
    pg.route(re.compile(r'https://(?!localhost).*'), lambda r: r.abort())
    pg.goto(f"{BASE}/web/?demo&yo={yo}" + (f'&piel={piel}' if piel else '')); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(800)
    return c, pg
def cerrar(pg): pg.evaluate("document.querySelector('#dlg')?.open && document.querySelector('#dlg').close()")
def clic(pg, sel):
    # un botón que no existe o un aviso que lo tapa (contra la base) no aborta la corrida: la comprobación siguiente falla por su cuenta
    try: pg.click(sel, timeout=2500)
    except Exception: pass
def ir_dia(pg, d): pg.evaluate(f"document.querySelector('#dias [data-d=\"{d}\"]').click()"); pg.wait_for_timeout(450)
def tab(pg, t): pg.click(f'#tabs [data-t="{t}"]'); pg.wait_for_timeout(350)

# ---------------------------------------------------------------- D-S7
S7 = """(caso) => { const I = __it27, E = I.E; E.slots = E.slots.filter(s => s.id != 'x9'); E.plan = E.plan.filter(p => !/^x9/.test(p.id));
  if (!E.lugares.find(l => l.id == 'l1')) E.lugares.push({ id: 'l1', nombre: 'Lugar Uno', tipo: 'comida', ciudad: 'Roma' });
  E.slots.push({ id: 'x9', d: 9, momento: 'cena', estado: caso == 'sin' ? 'elegido' : 'reservado', elegido: 'l1', ancla: true, h: '20:30', reserva_hora: '20:30' });
  E.candidatas = E.candidatas.filter(c => c.slot_id != 'x9'); E.candidatas.push({ slot_id: 'x9', lugar_id: 'l1', propuesta_por: 'osv' });
  const mk = (id, c) => E.plan.push({ id, d: 9, h: '20:30', quien: 'ambos', txt: 'Cena en Lugar Uno', lugar_id: 'l1', reservado: 'si', cancelada: c, dur_min: 90 });
  if (caso == 'res') mk('x9p', false); if (caso == 'can') mk('x9p', true); if (caso == 'otra') { mk('x9p', true); mk('x9q', false); }
  I.pintar(); }"""
T7 = {'es': dict(res='Reservado', canc='Reserva cancelada', eat_res='Reservado a las 20:30', eat_sin='Elegido, falta reservar', trip_res='Reserva confirmada', pend_sin='falta reservar'),
      'en': dict(res='Booked', canc='Booking cancelled', eat_res='Booked for 20:30', eat_sin='Chosen, needs a booking', trip_res='Booking confirmed', pend_sin='needs a booking')}
def s7(b):
    print('D-S7 · reserva ligada a una votación: Día, Eat, Trip y Pendientes dicen lo mismo (es y en, Teo y Mia)')
    for idioma in ('es', 'en'):
        for yo in ('osv', 'lau'):
            T = T7[idioma]
            for caso in ('sin', 'res', 'can', 'otra'):
                P = f'{idioma} {NOM[yo]} {caso}'
                c, pg = abrir(b, idioma, yo); pg.evaluate(S7, caso)
                ir_dia(pg, 9)
                dia = pg.evaluate("(() => { const b = document.querySelector('#t-dia button.hj-nombre[data-ficha=\"s-x9\"]'); const r = b && b.closest('.cuerpo'); return r ? r.innerText.replace(/\\s+/g, ' ') : null; })()")
                tab(pg, 'comer'); eat = pg.evaluate("(document.querySelector('#t-comer .slot .estado') || {}).textContent")
                tab(pg, 'mas'); pg.evaluate("document.querySelector('#t-mas [data-sub=\"reservas\"]')?.click()"); pg.wait_for_timeout(450)
                trip = pg.evaluate("document.querySelector('#t-mas').innerText.replace(/\\s+/g, ' ')")
                tab(pg, 'falta'); pend = pg.evaluate("document.querySelector('#t-falta').innerText.replace(/\\s+/g, ' ')")
                if caso == 'sin':
                    ok(f'{P} · Día: la fila del slot no dice reservado ni cancelado', dia is not None and T['res'] not in dia and T['canc'] not in dia, dia)
                    ok(f'{P} · Eat: «{T["eat_sin"]}»', eat == T['eat_sin'], eat)
                    ok(f'{P} · Pendientes: dice que falta reservar', T['pend_sin'] in pend, pend[:200])
                elif caso == 'res':
                    ok(f'{P} · Día: «{T["res"]}»', dia is not None and T['res'] in dia and T['canc'] not in dia, dia)
                    ok(f'{P} · Eat: «{T["eat_res"]}»', eat == T['eat_res'], eat)
                    ok(f'{P} · Trip: «{T["trip_res"]}»', T['trip_res'] in trip, trip[:200])
                    ok(f'{P} · Pendientes: no dice que falte reservar', T['pend_sin'] not in pend, pend[:200])
                elif caso == 'can':
                    ok(f'{P} · Día: «{T["canc"]}» y no «{T["res"]}» (D-S7)', dia is not None and T['canc'] in dia and T['res'] not in dia, dia)
                    ok(f'{P} · Eat: «{T["canc"]}»', eat == T['canc'], eat)
                    ok(f'{P} · Trip: «{T["canc"]}» y no confirmada', T['canc'] in trip and T['trip_res'] not in trip, trip[:200])
                    ok(f'{P} · Pendientes: no dice que falte reservar (la reserva existió y está cancelada) ni que esté reservado', T['pend_sin'] not in pend and f'Lugar Uno: {T["res"].lower()}' not in pend.lower(), pend[:200])
                else:
                    ok(f'{P} · Día: otra reserva vigente del mismo slot, sigue «{T["res"]}»', dia is not None and T['res'] in dia and T['canc'] not in dia, dia)
                    ok(f'{P} · Eat: sigue «{T["eat_res"]}»', eat == T['eat_res'], eat)
                    ok(f'{P} · Trip: una cancelada y una confirmada', T['canc'] in trip and T['trip_res'] in trip, trip[:200])
                ok(f'{P} · sin errores de página', not pg.errs, pg.errs); c.close()

# ---------------------------------------------------------------- D-S6
SEED6 = """([votos, env, firmas]) => { const I = __it27, E = I.E;
  E.acuerdos.forEach(a => { a.osv = true; a.lau = true; });
  if (!E.lugares.find(l => l.id == 'l1')) E.lugares.push({ id: 'l1', nombre: 'Lugar Uno', tipo: 'comida', ciudad: 'Roma' });
  const cer = Object.fromEntries(['dom', 'lun', 'mar', 'mie', 'jue', 'vie', 'sab'].map(k => [k, [['10:00', '23:59']]])); E.lugares.find(l => l.id == 'l1').horario = cer;
  E.slots = E.slots.filter(s => s.id != 'x9'); E.candidatas = E.candidatas.filter(c => c.slot_id != 'x9'); E.votos = E.votos.filter(v => v.slot_id != 'x9'); E.votos_enviados = E.votos_enviados.filter(v => v.slot_id != 'x9');
  E.slots.push({ id: 'x9', d: 9, momento: 'cena', estado: 'abierto', ancla: true, h: '20:30', desbloqueo: firmas }); E.candidatas.push({ slot_id: 'x9', lugar_id: 'l1', propuesta_por: 'osv' });
  for (const r of votos) E.votos.push({ slot_id: 'x9', lugar_id: 'l1', rol: r, valor: 'si', ronda: 1 });
  for (const r of env) E.votos_enviados.push({ slot_id: 'x9', rol: r, ronda: 1 }); I.pintar(); }"""
def s6(b):
    print('D-S6 · retirar mi firma con resultado decidible (coincidencia en un lugar abierto)')
    TX = {'es': dict(retira='Retirar mi firma', toast='Retiraste tu firma.', rech='Ese voto ya da un resultado que se puede decidir.', gen='El servidor no aceptó el cambio'),
          'en': dict(retira='Withdraw my signature', toast='You withdrew your signature.', rech='That vote already gives a result you can decide.', gen='The server did not accept the change')}
    for idioma in ('es', 'en'):
        for yo in ('osv', 'lau'):
            otro = 'lau' if yo == 'osv' else 'osv'; T = TX[idioma]; P = f'{idioma} {NOM[yo]}'
            c, pg = abrir(b, idioma, yo)
            pg.evaluate(SEED6, [['osv', 'lau'], ['osv', 'lau'], {yo: True}]); tab(pg, 'comer'); ir_dia(pg, 9)
            tiene = lambda: pg.evaluate("!!document.querySelector('#t-comer .slot [data-acc=\"retirar_reabrir\"]')")
            ok(f'{P} · con firma mía suelta y resultado decidible se ve «{T["retira"]}»', tiene() and T['retira'] in pg.inner_text('#t-comer .slot'), pg.inner_text('#t-comer .slot')[:300])
            clic(pg, '#t-comer .slot [data-acc="retirar_reabrir"]'); pg.wait_for_timeout(1500)
            st = pg.evaluate("(() => { const s = __it27.E.slots.find(x => x.id == 'x9'); return [s.estado, s.ronda || 1, s.desbloqueo || {}]; })()")
            cuerpo = pg.evaluate("document.body.innerText"); cerrar(pg)
            ok(f'{P} · retirar funciona: mi firma queda en falso y el botón desaparece', st[2].get(yo) is False and st[0] == 'abierto' and not tiene(), (st, pg.inner_text('#t-comer .slot')[:200]))
            ok(f'{P} · y no hay aviso de rechazo («{T["gen"]}»)', T['gen'] not in cuerpo and 'ya da un resultado' not in cuerpo and 'already gives a result' not in cuerpo.replace(T['toast'], ''), cuerpo[-300:])
            # la firma del otro no la quita mi retiro
            pg.evaluate(SEED6, [['osv', 'lau'], ['osv', 'lau'], {otro: True, yo: True}]); tab(pg, 'comer'); ir_dia(pg, 9)
            clic(pg, '#t-comer .slot [data-acc="retirar_reabrir"]'); pg.wait_for_timeout(1500); cerrar(pg)
            st = pg.evaluate("(() => { const s = __it27.E.slots.find(x => x.id == 'x9'); return s.desbloqueo || {}; })()")
            ok(f'{P} · retirar solo quita la mía, la de {NOM[otro]} sigue', st.get(yo) is False and st.get(otro) is True, st)
            # pedir volver a votar con resultado decidible sigue rechazado, con la frase del idioma (no el genérico en inglés)
            pg.evaluate(SEED6, [['osv', 'lau'], ['osv', 'lau'], {}]); pg.wait_for_timeout(200)
            pg.evaluate("__it27.rpcCola('reabrir_slot', { p_slot: 'x9', p_quiero: true })"); pg.wait_for_timeout(1500)
            st = pg.evaluate("(() => { const s = __it27.E.slots.find(x => x.id == 'x9'); return [s.estado, s.ronda || 1, s.desbloqueo || {}]; })()"); cuerpo = pg.evaluate("document.body.innerText")
            ok(f'{P} · pedir con resultado decidible sigue rechazado y lo dice en {idioma}: «{T["rech"]}»', st[0] == 'abierto' and not st[2].get(yo) and T['rech'] in cuerpo and T['gen'] not in cuerpo, (st, cuerpo[-300:]))
            ok(f'{P} · sin errores de página', not pg.errs, pg.errs); c.close()

# ---------------------------------------------------------------- D-N5
N5 = """([d, a, b, quien]) => { const I = __it27; for (const h of I.E.hoteles) h.borrado = new Date().toISOString();
  I.E.plan.push({ id: 'dn-a', d, h: '12:00', quien, txt: a, dur_min: 120, lat: 41.9, lng: 12.48 }); I.E.plan.push({ id: 'dn-b', d, h: '12:30', quien, txt: b, dur_min: 60, lat: 41.9005, lng: 12.4805 }); I.pintar(); }"""
VIS5 = """(() => { const a = document.querySelector('#cab-dia .avisos.compacto .aviso'); if (!a) return null; const sp = a.children[1], cs = getComputedStyle(a), r = a.getBoundingClientRect();
  return { txt: sp.innerText.replace(/\\s+/g, ' ').trim(), aria: a.getAttribute('aria-label'), largo: a.dataset.largo, cortado: sp.scrollHeight > sp.clientHeight + 1, h: Math.round(r.height), pt: parseFloat(cs.paddingTop), pb: parseFloat(cs.paddingBottom) }; })()"""
def s5(b):
    print('D-N5 · aviso compacto de encime con nombres reales y largos (antes del viaje, 144 días, día 3)')
    NA, NB = 'Galleria Borghese con visita guiada', 'Aperitivo en la terraza del Pincio'
    LA, LB = 'Visita guiada extraordinaria a la basílica, los jardines y la galería de los mapas con audioguía incluida', 'Almuerzo largo con degustación de cinco platos en la terraza panorámica del mirador'
    for idioma in ('es', 'en'):
        for (w, h) in ((360, 740), (320, 568), (390, 844)):
            for nom, (x, y) in (('real', (NA, NB)), ('largo', (LA, LB))):
                for yo, quien in (('osv', 'ambos'), ('osv', 'osv'), ('lau', 'osv')):
                    P = f'{idioma} {w}x{h} {nom} {NOM[yo]} para {quien}'
                    c, pg = abrir(b, idioma, yo, w, h, RELOJES['144']); ir_dia(pg, 3); pg.evaluate(N5, [3, x, y, quien]); pg.wait_for_timeout(700)
                    m = pg.evaluate(VIS5)
                    if not m: ok(f'{P} · hay aviso compacto', False, 'sin aviso'); c.close(); continue
                    t = m['txt']
                    ok(f'{P} · se lee entero: las dos horas y sin recorte', '(12:00-14:00)' in t.replace('12:00-14:00', '(12:00-14:00)') and '12:30-13:30' in t and not m['cortado'] and '…' not in t, (t, m['cortado']))
                    if quien == 'osv' and yo == 'osv': ok(f'{P} · a quien mira se le dice «{"para ti" if idioma == "es" else "for you"}»', (' para ti:' in t) if idioma == 'es' else (' for you:' in t), t)
                    if quien == 'osv' and yo == 'lau': ok(f'{P} · a la otra persona le dice «{"para Teo" if idioma == "es" else "for Teo"}»', ('para Teo:' in t) if idioma == 'es' else ('for Teo:' in t), t)
                    ok(f'{P} · tiene aire vertical (padding ≥ 2 px, la base tenía 0) y alto de 48 px', m['pt'] >= 2 and m['pb'] >= 2 and 48 <= m['h'] <= 49, m)
                    if m['aria']: ok(f'{P} · si el nombre se acortó, el completo va en aria-label', x in m['aria'] and y in m['aria'], m['aria'])
                    if nom == 'real' and w >= 360: ok(f'{P} · con nombres reales a {w} px, el sentido y los dos nombres reconocibles', 'Galleria' in t and 'Aperitivo' in t, t)
                    if yo == 'osv' and quien == 'ambos' and w == 360:
                        tab(pg, 'falta'); pend = pg.evaluate("document.querySelector('#t-falta').innerText.replace(/\\s+/g, ' ')")
                        ok(f'{P} · Pendientes conserva los nombres completos', x in pend and y in pend, pend[:300])
                    ok(f'{P} · sin errores de página', not pg.errs, pg.errs); c.close()

# ---------------------------------------------------------------- D-N6 y D-N8
FECHA = """(() => { const P = document.querySelector('#portada'), f = P.querySelector('.pt-fecha'), bb = f && f.querySelector('b'); if (!bb) return null; const q = f.getBoundingClientRect(), cl = P.querySelector('.pt-clima'), r = P.getBoundingClientRect();
  const k = cl && cl.getBoundingClientRect(); const l1 = P.querySelector('.pt-clima .pt-l1');
  return { t: bb.innerText, sw: bb.scrollWidth, cw: bb.clientWidth, fw: Math.round(q.width), corta: P.classList.contains('corta'), enc: !!(k && !(q.right <= k.left || q.left >= k.right || q.bottom <= k.top || q.top >= k.bottom)),
    dentro: q.left >= r.left - 1 && q.right <= r.right + 1, clima: l1 ? [l1.scrollWidth, l1.clientWidth, l1.innerText] : null, abrev: bb.dataset.abrev || '' }; })()"""
def s6n(b):
    print('D-N6 · la fecha de la portada se lee entera a 320, 360 y 390 px (3 pieles, es y en, días 3 a 18)')
    DIAS = re.compile(r'^(Lun|Mar|Mié|Jue|Vie|Sáb|Dom|Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b')
    for piel in ('memphis', 'olivetti', 'italia'):
        for idioma in ('es', 'en'):
            for w, h in ((320, 568), (360, 740), (390, 844)):
                mal = []; n = 0; abrevs = 0
                c, pg = abrir(b, idioma, 'osv', w, h, RELOJES['13'], piel)
                for d in range(3, 19):
                    ir_dia(pg, d); m = pg.evaluate(FECHA); n += 1
                    if not m: mal.append((d, 'sin placa')); continue
                    if m['sw'] > m['cw'] + 1 or '…' in m['t'] or m['enc'] or not m['dentro']: mal.append((d, m))
                    if m['abrev']:
                        abrevs += 1
                        if not DIAS.match(m['t']): mal.append((d, 'abreviatura rara', m['t']))
                ok(f'{piel} {idioma} {w}px · fecha entera, sin «…», sin encimar el clima y dentro de la portada en {n} días ({abrevs} con abreviatura)', not mal and not pg.errs, (mal[:2], pg.errs))
                c.close()
def s8(b):
    print('D-N8 · zoom al 200 % (180, 190 y 195 px): placa visible, clima entero, «Editar» sin encimar el título')
    for piel in ('memphis', 'olivetti', 'italia'):
        for idioma in ('es', 'en'):
            for w in (180, 190, 195):
                mal = []
                for rl in ('144', '13'):
                    c, pg = abrir(b, idioma, 'osv', w, 640, RELOJES[rl], piel)
                    for d in (3, 7):
                        ir_dia(pg, d); m = pg.evaluate(FECHA)
                        if not m or m['fw'] < 50 or m['sw'] > m['cw'] + 1 or '…' in m['t'] or not m['dentro']: mal.append((rl, d, m))
                        if m and m['clima'] and m['clima'][0] > m['clima'][1] + 1: mal.append((rl, d, 'clima cortado', m['clima']))
                        sol = pg.evaluate("[...document.querySelectorAll('#dia .paso-cab')].filter(c => { const h = c.querySelector('h3'), e = c.querySelector('button.editar'); if (!h || !e) return false; const a = h.getBoundingClientRect(), x = e.getBoundingClientRect(); return Math.min(a.bottom, x.bottom) - Math.max(a.top, x.top) > 1 && Math.min(a.right, x.right) - Math.max(a.left, x.left) > 1; }).length")
                        if sol: mal.append((rl, d, 'Editar encima del título', sol))
                        if pg.evaluate("document.documentElement.scrollWidth > innerWidth + 1"): mal.append((rl, d, 'desborde horizontal'))
                    if pg.errs: mal.append(pg.errs)
                    c.close()
                ok(f'{piel} {idioma} {w}px · placa de la fecha ≥ 50 px y entera, clima entero, «Editar» libre, sin desborde (2 relojes × 2 días)', not mal, mal[:2])

# ---------------------------------------------------------------- D-N7
HOY = """(() => { const h = document.querySelector('#hoy'); if (!h || h.hidden || getComputedStyle(h).display === 'none') return { vis: false };
 const r = h.getBoundingClientRect(), tabs = document.querySelector('#tabs');
 const ctl = [...document.querySelectorAll('button, a[href], summary, input, select, textarea, [role=button], [tabindex="0"]')].filter(e => e !== h && !h.contains(e) && !tabs.contains(e) && !e.closest('#fab, #fab-menu') && e.checkVisibility && e.checkVisibility({ visibilityProperty: true })).map(e => [e, e.getBoundingClientRect()]).filter(([e, q]) => q.width > 2 && q.height > 2 && q.bottom > 0 && q.top < innerHeight);
 const tapa = ctl.filter(([e, q]) => q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top && (Math.min(q.right, r.right) - Math.max(q.left, r.left)) * (Math.min(q.bottom, r.bottom) - Math.max(q.top, r.top)) > 16).map(([e, q]) => (e.innerText || e.getAttribute('aria-label') || e.className || e.tagName).toString().trim().slice(0, 30));
 const fab = document.querySelector('#fab'), fr = fab && fab.getBoundingClientRect(); const solFab = !!(fr && fr.width && !(fr.left >= r.right || fr.right <= r.left || fr.top >= r.bottom || fr.bottom <= r.top));
 return { vis: true, tapa, solFab, enPantalla: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth }; })()"""
# posiciones de desplazamiento donde la base lo dejaba encima de un control (medidas con la matriz del calificador, 16 días × 3 posiciones × es/en × 4 tamaños)
REPRO7 = [('v2', 'es', 412, 915, 12, 224), ('v2', 'en', 412, 915, 12, 217), ('v3', 'es', 320, 568, 3, 1517), ('v3', 'es', 320, 568, 12, 296), ('v3', 'es', 360, 740, 3, 1342), ('v3', 'es', 360, 740, 12, 202),
          ('v3', 'es', 390, 844, 12, 140), ('v3', 'es', 412, 915, 12, 0), ('v3', 'en', 320, 568, 3, 1477), ('v3', 'en', 320, 568, 12, 276), ('v3', 'en', 360, 740, 12, 190), ('v3', 'en', 390, 844, 12, 133), ('v3', 'en', 412, 915, 11, 221)]
def s7n(b):
    print('D-N7 · «Hoy» no tapa ningún control en las posiciones donde antes lo tapaba (en viaje)')
    for rl, idioma, w, h, d, y in REPRO7:
        c, pg = abrir(b, idioma, 'osv', w, h, RELOJES[rl]); ir_dia(pg, d); pg.evaluate(f"scrollTo(0, {y})"); pg.wait_for_timeout(700); m = pg.evaluate(HOY)
        ok(f'{rl} {idioma} {w}x{h} día {d} desplazamiento {y} · «Hoy» visible, sin tapar un control ni el flotante', m['vis'] and not m['tapa'] and not m['solFab'] and m['enPantalla'], m)
        ok(f'{rl} {idioma} {w}x{h} día {d} desplazamiento {y} · sin errores de página', not pg.errs, pg.errs); c.close()

with sync_playwright() as p:
    b = p.chromium.launch()
    for nombre, f in (('s7', s7), ('s6', s6), ('n5', s5), ('n6', s6n), ('n8', s8), ('n7', s7n)):
        if SOLO and SOLO != nombre: continue
        try: f(b)
        except Exception as e: ok(f'{nombre}: la prueba pudo completarse', False, repr(e)[:300])
    b.close()
print(f'\n{ok_n} pasan, {fallas} fallan')
sys.exit(1 if fallas else 0)
