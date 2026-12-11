# Vuelta 4a · pantalla: D-N1, D-N2 (Day), D-N3, D-N6 (Eat), D-N4 (simulador) y D-N5 (To do), en la demo, es y en, 360 y 390 px.
#   BASE=http://localhost:8837 nice -n 15 python3 scripts/prueba_p9_vuelta4a.py
# El reloj se fija DENTRO de la ventana de 30 días (el calificador lo hizo a 13 días del inicio); sin eso el arreglo de D-N1 no se ve.
import os, re, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'r9'))
import pw_r9 as P
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8837')
RELOJ = '2032-04-20T12:00:00'
# SOLO=dia|eat|todo|simulador acota la corrida (cada parte abre varios navegadores, uno a la vez).
SOLO = os.environ.get('SOLO', '')
def va(*p): return (SOLO == '' or SOLO in p)
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:500])
def abrir(b, ids=None, idioma='es', yo=None, ancho=390, alto=844, reloj=RELOJ, extra=None):
    c = b.new_context(viewport={'width': ancho, 'height': alto}, service_workers='block')
    if reloj: c.clock.set_fixed_time(reloj)
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)[:200]))
    pg.route(re.compile(r'https://(?!localhost).*'), lambda r: r.abort())
    if ids:
        cuerpo = 'export default ' + P.muestra(ids, extra) + ';'
        pg.route(re.compile(r'.*/web/muestra\.js(\?.*)?$'), lambda r: r.fulfill(status=200, content_type='text/javascript', body=cuerpo))
    pg.goto(f"{BASE}/web/?demo" + (f"&yo={yo}" if yo else '')); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(900)
    return c, pg
def it(pg, js, *a): return pg.evaluate("(a) => { const I = window.__it27; " + js + " }", list(a))
def dia(pg, d): pg.evaluate(f"document.querySelector('#dias [data-d=\"{d}\"]').click()"); pg.wait_for_timeout(450)

# Montaje: n pares de actividades que se enciman en el día 3 (un aviso «se enciman» cada par), sin hotel (aviso rojo) y una entrada por comprar.
def montar(pg, pares, sin_hotel=True):
    it(pg, """const [pares, sinHotel] = a;
      if (sinHotel) for (const h of I.E.hoteles) h.borrado = new Date().toISOString();
      for (let i = 0; i < pares; i++) {
        const h = 8 + i, hh = n => String(n).padStart(2, '0') + ':00';
        I.E.plan.push({ id: 'vq-a' + i, d: 3, h: hh(h) + '', quien: 'ambos', txt: 'Prueba A' + i, dur_min: 120, lat: 41.9 + i / 1000, lng: 12.48 });
        I.E.plan.push({ id: 'vq-b' + i, d: 3, h: String(h).padStart(2, '0') + ':30', quien: 'ambos', txt: 'Prueba B' + i, dur_min: 60, lat: 41.9005 + i / 1000, lng: 12.4805 });
      }
      I.pintar();""", pares, sin_hotel)
    pg.wait_for_timeout(500)
MED = """(() => {
  const barra = document.querySelector('#tabs').getBoundingClientRect().top, p = document.querySelector('#dia .hilo .paso, #dia .hilo .pasox');
  const t = p && (p.querySelector('h3, .quien-t') || p), h = p && (p.querySelector('.quien-t') || p);
  const av = [...document.querySelectorAll('#cab-dia .avisos .aviso')].filter(x => getComputedStyle(x).display !== 'none');
  const liga = document.querySelector('#cab-dia .avisos .liga');
  return { barra: Math.round(barra), tituloAbajo: t ? Math.round(t.getBoundingClientRect().bottom + scrollY) : null, horaArriba: h ? Math.round(h.getBoundingClientRect().top + scrollY) : null,
    avisos: av.map(x => x.innerText.trim()), liga: liga ? liga.innerText.trim() : '', n: liga ? +liga.dataset.n : 0, desbordeX: document.documentElement.scrollWidth > innerWidth + 1 };
})()"""

with sync_playwright() as pw:
    b = pw.chromium.launch()
    print('D-N1 · la primera actividad cabe sobre la barra (≥12 px), con reloj a 13 días del viaje')
    for idioma in (('es', 'en') if va('dia') else ()):
        for (w, h) in ((360, 740), (390, 844)):
            for pares in (0, 1, 3, 10):
                c, pg = abrir(b, idioma=idioma, ancho=w, alto=h)
                dia(pg, 3); montar(pg, pares)
                m = pg.evaluate(MED); et = f'{idioma} {w}x{h} pares={pares}'
                ok(f'D-N1 {et}: hora y título terminan ≥12 px sobre la barra ({m["tituloAbajo"]} vs {m["barra"]})', m['tituloAbajo'] is not None and m['tituloAbajo'] <= m['barra'] - 12, m)
                ok(f'D-N1 {et}: queda al menos un aviso visible', len(m['avisos']) >= 1, m)
                ok(f'D-N1 {et}: sin desborde horizontal', not m['desbordeX'], m)
                if pares >= 1:
                    ok(f'D-N1 {et}: el aviso visible más grave es el encime y el resto va a «N avisos más»', re.search(r'overlap|se enciman|same place|mismo lugar', m['avisos'][0], re.I) is not None and (m['n'] > 0 or len(m['avisos']) >= pares), m)
                # Integrador (D-N1 de la cuarta calificación): en la fila compacta el contador visible es corto («4 más»).
                if m['n']: ok(f'D-N1 {et}: el contador dice «N avisos más» ({m["liga"]})', re.search(r'\d+ (more( alerts?)?|(avisos? )?más)', m['liga']) is not None, m)
                c.close()
    # el mismo montaje con F01+F03 (viaje con hospedajes y traslados sin cargar): es el caso que cruzaba la barra en 629 a 829
    for idioma in (('es', 'en') if va('dia') else ()):
        c, pg = abrir(b, ids='F01+F03', idioma=idioma, ancho=360, alto=740)
        dia(pg, 3); montar(pg, 3, sin_hotel=True)
        m = pg.evaluate(MED)
        ok(f'D-N1 F01+F03 {idioma} 360x740: la primera actividad cabe ({m["tituloAbajo"]} vs {m["barra"]})', m['tituloAbajo'] <= m['barra'] - 12, m)
        c.close()
    # lejos del viaje (reloj real, más de 30 días): el aviso «Antes del viaje» ya recoge lo grave; la primera actividad no se mueve
    for idioma in (('es', 'en') if va('dia') else ()):
        c, pg = abrir(b, idioma=idioma, ancho=360, alto=740, reloj=None)
        dia(pg, 3); montar(pg, 3)
        m = pg.evaluate(MED)
        ok(f'D-N1 lejos del viaje {idioma} 360x740: la primera actividad cabe ({m["tituloAbajo"]} vs {m["barra"]})', m['tituloAbajo'] <= m['barra'] - 12, m)
        c.close()

    print('D-N2 · un encime real entre dos lugares distintos no queda en «N avisos más» mientras se destacan hotel y entrada')
    for idioma in (('es', 'en') if va('dia') else ()):
        for (w, h) in ((360, 740), (390, 844)):
            c, pg = abrir(b, idioma=idioma, ancho=w, alto=h)
            dia(pg, 3)
            it(pg, """for (const h of I.E.hoteles) h.borrado = new Date().toISOString();
              I.E.plan.push({ id: 'vq-museo', d: 3, h: '10:00', quien: 'ambos', txt: 'Museo de prueba', dur_min: 150, lat: 41.9, lng: 12.48, boleto_obligatorio: true });
              I.E.plan.push({ id: 'vq-pizza', d: 3, h: '11:00', quien: 'ambos', txt: 'Pizzería de prueba', dur_min: 90, lat: 41.9003, lng: 12.4803 });
              I.pintar();""")
            pg.wait_for_timeout(500)
            m = pg.evaluate(MED); vis = ' | '.join(m['avisos'])
            ok(f'D-N2 {idioma} {w}x{h}: el encime de museo y pizzería está entre los avisos visibles', re.search(r'Museo de prueba.*(se enciman|overlap)|(overlap|se enciman).*Museo|Pizzer', vis, re.I) is not None and re.search(r'overlap|se enciman', vis, re.I) is not None, m)
            ok(f'D-N2 {idioma} {w}x{h}: y la primera actividad sigue cabiendo', m['tituloAbajo'] <= m['barra'] - 12, m)
            c.close()

    print('D-N3 · clic forzado en Eat: la demo juzga contra el estado anterior y la guarda está también en el clic')
    SEED = """([votos, env, cand, acu, cerrados, turno]) => { const I = __it27, E = I.E;
      E.acuerdos.forEach(a => { a.osv = acu; a.lau = acu; }); { const e = E.acuerdos.find(x => x.id == 'empate'); if (e) { e.primer_turno_osv = turno; e.primer_turno_lau = turno; e.primer_turno = turno; } }
      const cer = Object.fromEntries(['dom', 'lun', 'mar', 'mie', 'jue', 'vie', 'sab'].map(k => [k, null]));
      for (const [id, n] of [['l1', 'Lugar Uno'], ['l2', 'Lugar Dos'], ['l3', 'Lugar Tres']]) { const x = E.lugares.find(z => z.id == id) || (E.lugares.push({ id, nombre: n, tipo: 'comida', ciudad: 'Roma', lat: 41.9, lng: 12.47 }), E.lugares[E.lugares.length - 1]); x.horario = cerrados.includes(id) ? cer : undefined; }
      E.slots = E.slots.filter(s => s.id != 'x9'); E.candidatas = E.candidatas.filter(c => c.slot_id != 'x9'); E.votos = E.votos.filter(v => v.slot_id != 'x9'); E.votos_enviados = E.votos_enviados.filter(v => v.slot_id != 'x9');
      E.slots.push({ id: 'x9', d: 9, momento: 'cena', estado: 'abierto', ancla: true, h: '20:30' });
      for (const [l, por] of cand) E.candidatas.push({ slot_id: 'x9', lugar_id: l, propuesta_por: por });
      for (const [r, l, v] of votos) E.votos.push({ slot_id: 'x9', lugar_id: l, rol: r, valor: v, ronda: 1 });
      for (const r of env) E.votos_enviados.push({ slot_id: 'x9', rol: r, ronda: 1 }); I.pintar(); }"""
    def sembrar(pg, votos, cand, env=('osv', 'lau'), acu=True, cerrados=(), turno=None):
        pg.evaluate("document.querySelector('#dlg')?.open && document.querySelector('#dlg').close()")
        pg.evaluate(SEED, [votos, list(env), cand, acu, list(cerrados), turno])
        pg.click('#tabs [data-t="comer"]'); pg.wait_for_timeout(500); pg.click('#dias [data-d="9"]'); pg.wait_for_timeout(500)
    def estado(pg): return pg.evaluate("(() => { const s = __it27.E.slots.find(x => x.id == 'x9'); return [s.estado, s.elegido || null]; })()")
    def forzar(pg, lugar):
        pg.evaluate("""(lugar) => { const s = [...document.querySelectorAll('#t-comer .slot')].find(x => x.innerText.includes('Lugar'));
          const b = document.createElement('button'); b.dataset.acc = 'elegir'; b.dataset.lugar = lugar; b.dataset.slot = 'x9'; s.appendChild(b); b.click(); }""", lugar)
        pg.wait_for_timeout(1800)
    DOS = lambda *ls: [(r, l, 'si') for r in ('osv', 'lau') for l in ls]
    CASOS = [
      ('lugar propio (sin coincidencia)', dict(votos=[('osv', 'l1', 'si'), ('lau', 'l2', 'si')], cand=[('l1', 'osv'), ('l2', 'lau')]), 'l1'),
      ('lugar vetado', dict(votos=[('osv', 'l1', 'si'), ('lau', 'l1', 'veto'), ('lau', 'l2', 'si')], cand=[('l1', 'osv'), ('l2', 'lau')]), 'l1'),
      ('lugar cerrado (coincidencia en cerrado)', dict(votos=DOS('l1'), cand=[('l1', 'osv'), ('l2', 'lau')], cerrados=('l1',)), 'l1'),
      ('empate sin primer turno acordado', dict(votos=DOS('l1', 'l2'), cand=[('l1', 'osv'), ('l2', 'lau')]), 'l1'),
      ('empate con turno del otro', dict(votos=DOS('l1', 'l2'), cand=[('l1', 'osv'), ('l2', 'lau')], turno='lau'), 'l1'),
    ]
    for idioma in (('es', 'en') if va('eat') else ()):
        for ancho in (360, 390):
            c, pg = abrir(b, idioma=idioma, yo='osv', ancho=ancho, alto=844)
            for nombre, kw, lugar in CASOS:
                sembrar(pg, **kw); forzar(pg, lugar)
                st = estado(pg)
                ok(f'D-N3 {idioma} {ancho}: clic forzado en {nombre}: no decide ({st})', st[0] == 'abierto' and st[1] is None, st)
                ok(f'D-N3 {idioma} {ancho}: {nombre}: no dice «Decidido»', not re.search(r'Decidido\.|Decided\.', pg.inner_text('body')))
            # controles: lo que la pantalla sí ofrece sigue decidiendo
            sembrar(pg, votos=DOS('l1'), cand=[('l1', 'osv'), ('l2', 'lau')])
            pg.evaluate("document.querySelector('#t-comer [data-acc=\"elegir\"]')?.click()"); pg.wait_for_timeout(1800)
            st = estado(pg); ok(f'D-N3 {idioma} {ancho}: control, coincidencia de los dos: sí decide ({st})', st == ['elegido', 'l1'], st)
            sembrar(pg, votos=DOS('l1', 'l2'), cand=[('l1', 'osv'), ('l2', 'lau')], turno='osv')
            pg.evaluate("document.querySelector('#t-comer [data-acc=\"elegir\"]')?.click()"); pg.wait_for_timeout(1800)
            st = estado(pg); ok(f'D-N3 {idioma} {ancho}: control, empate con mi turno: sí decide ({st})', st[0] == 'elegido', st)
            # la RPC de la demo (aun sin la guarda del clic) rechaza contra el estado anterior, revierte lo optimista y dice el motivo
            sembrar(pg, **CASOS[0][1])
            pg.evaluate("""() => { const I = __it27; I.rpcCola?.('elegir_slot', { p_slot: 'x9', p_lugar: 'l1' }, () => I.cambio({ table: 'slots', eventType: 'UPSERT', new: { ...I.E.slots.find(x => x.id == 'x9'), estado: 'elegido', elegido: 'l1' } })); }""")
            pg.wait_for_timeout(2500)
            st = estado(pg); dlg = pg.evaluate("document.querySelector('#dlg')?.open ? document.querySelector('#dlg').innerText : ''")
            ok(f'D-N3 {idioma} {ancho}: la RPC de la demo rechaza el lugar propio y revierte lo optimista ({st})', st == ['abierto', None], st)
            ok(f'D-N3 {idioma} {ancho}: y se muestra el motivo ({dlg[:80]!r})', len(dlg) > 20, dlg)
            sembrar(pg, votos=DOS('l1', 'l2'), cand=[('l1', 'osv'), ('l2', 'lau')])
            pg.evaluate("""() => { const I = __it27; I.rpcCola?.('elegir_slot', { p_slot: 'x9', p_lugar: 'l1' }, () => I.cambio({ table: 'slots', eventType: 'UPSERT', new: { ...I.E.slots.find(x => x.id == 'x9'), estado: 'elegido', elegido: 'l1' } })); }""")
            pg.wait_for_timeout(2500)
            st = estado(pg); ok(f'D-N3 {idioma} {ancho}: la RPC de la demo rechaza el empate sin primer turno ({st})', st == ['abierto', None], st)
            # reabrir_slot: sobre un slot que no está elegido, el servidor responde «solo se reabre lo elegido»: nada queda pidiendo reabrir
            sembrar(pg, votos=DOS('l1'), cand=[('l1', 'osv')])
            pg.evaluate("""() => { const I = __it27; I.rpcCola?.('reabrir_slot', { p_slot: 'x9', p_quiero: true }, () => I.cambio({ table: 'slots', eventType: 'UPSERT', new: { ...I.E.slots.find(x => x.id == 'x9'), desbloqueo: { osv: true } } })); }""")
            pg.wait_for_timeout(2500)
            d = pg.evaluate("JSON.stringify(__it27.E.slots.find(x => x.id == 'x9').desbloqueo || {})")
            ok(f'D-N3 {idioma} {ancho}: reabrir_slot sobre un slot abierto lo rechaza y no deja un desbloqueo suelto ({d})', d == '{}', d)
            c.close()

    # vuelta5b (P2-4): el resultado se calcula con TODAS las candidatas, como el servidor; si cae en un cerrado la pantalla dice «el lugar que salió del voto está cerrado ese día»
    # (antes: «el lugar que los dos eligieron…», que salía de una salida de voto que el servidor no iba a aceptar). Expectativa de texto cambiada; el fondo (decir la verdad, no «ningún lugar») sigue igual.
    print('D-N6 · coincidencia de los dos en un lugar cerrado: el texto dice la verdad')
    for idioma, frase, falsa in ((('es', 'el lugar que salió del voto está cerrado ese día', 'ningún lugar tiene el ♥ de los dos'), ('en', 'the place that came out of the vote is closed that day', 'no place has a ♥ from both')) if va('eat') else ()):
        c, pg = abrir(b, idioma=idioma, yo='osv', ancho=390, alto=844)
        sembrar(pg, votos=DOS('l1'), cand=[('l1', 'osv'), ('l2', 'lau')], cerrados=('l1',))
        t = pg.inner_text('#t-comer').replace('\xa0', ' ').lower()
        ok(f'D-N6 {idioma}: dice «{frase}»', frase in t, t[:600])
        ok(f'D-N6 {idioma}: no dice «{falsa}»', falsa not in t, t[:600])
        sembrar(pg, votos=[('osv', 'l1', 'si'), ('lau', 'l2', 'si')], cand=[('l1', 'osv'), ('l2', 'lau')])
        t = pg.inner_text('#t-comer').replace('\xa0', ' ').lower()
        ok(f'D-N6 {idioma}: control, sin ♥ en común y sin cerrados sigue diciendo que no hay ninguno', falsa in t and frase not in t, t[:600])
        c.close()

    print('D-N4 · el simulador usa la reserva con hora de la actividad (sembrada como lo haría un usuario, sin inyectar el contexto)')
    for idioma, patron in (('es', r'Reserva «Lugar Uno» de las 17:30'), ('en', r'Booking «Lugar Uno» at 17:30')):
        for ancho in (360, 390):
            if not va('simulador'): continue
            c, pg = abrir(b, idioma=idioma, yo=None, ancho=ancho, alto=844, reloj='2032-05-06T10:00:00+02:00')
            dia(pg, 6)
            it(pg, """I.E.plan.filter(p => p.d === 6).forEach(p => { p.borrado = new Date().toISOString(); }); I.E.slots = I.E.slots.filter(x => x.d !== 6);
              I.E.plan.push({ id: 'vq-p', d: 6, h: '15:00', quien: 'osv', txt: 'Paseo de prueba', dur_min: 60, lat: 41.9, lng: 12.48 });
              I.E.plan.push({ id: 'vq-sig', d: 6, h: '17:00', quien: 'ambos', txt: 'Aperitivo de prueba', lugar_id: 'l1', dur_min: 60, lat: 41.905, lng: 12.49 });
              if (!I.E.lugares.find(l => l.id == 'l1')) I.E.lugares.push({ id: 'l1', nombre: 'Lugar Uno', tipo: 'comida', ciudad: 'Roma', lat: 41.905, lng: 12.49 });
              I.E.slots.push({ id: 'vq-s', d: 6, momento: 'cena', estado: 'reservado', elegido: 'l1', reserva_hora: '17:30', h: '20:30', ancla: false });
              I.pintar();""")
            pg.wait_for_timeout(500)
            SIT = '.mg-sitio[data-mg-id="vq-p"]'
            pg.click(SIT + ' summary'); pg.wait_for_timeout(300)
            t = pg.inner_text(SIT).replace('\xa0', ' ')
            ok(f'D-N4 {idioma} {ancho}: el simulador de «Paseo» dice la reserva de las 17:30 además del encuentro de las 17:00', re.search(patron, t) is not None and ('17:00' in t), t[-700:])
            # sin reserva a otra hora (la del slot igual a la del encuentro): no hay segunda línea
            it(pg, "I.E.slots.find(x => x.id == 'vq-s').reserva_hora = '17:00'; I.pintar();"); pg.wait_for_timeout(400)
            pg.click(SIT + ' summary') if not pg.evaluate("document.querySelector('.mg-sitio[data-mg-id=\"vq-p\"] details')?.open") else None
            t2 = pg.inner_text(SIT).replace('\xa0', ' ')
            ok(f'D-N4 {idioma} {ancho}: con la reserva a la misma hora no hay segunda línea', re.search(patron.replace('17:30', '17:00'), t2) is None, t2[-400:])
            c.close()

    print('D-N5 · To do: tarea de redacción libre = «posible repetido» con «Unir» solo si es inequívoca')
    for idioma, tarea, pos, unir, nada in (('es', 'Sacar boleto del tren a Napoles', 'Posible repetido', 'Unir', 'Nada que unir'), ('en', 'Get the train ticket to Naples', 'Possible duplicate', 'Join them', '')):
        if not va('todo'): continue
        c, pg = abrir(b, ids='F01+F03', idioma=idioma, ancho=390, alto=844, reloj=None)
        it(pg, "I.E.tareas.push({ id: 'vq-t1', txt: a[0], txt_en: a[0], hecho: false, dueno: 'osv' }); I.pintar();", tarea)
        pg.evaluate("document.querySelector('#tabs [data-t=\"falta\"]').click()"); pg.wait_for_timeout(500)
        pg.evaluate("document.querySelectorAll('#t-falta details').forEach(d => d.open = true)"); pg.wait_for_timeout(200)
        n_unir = pg.locator('#t-falta [data-a="unir"]').count(); t = pg.inner_text('#t-falta').replace('\xa0', ' ')
        ok(f'D-N5 {idioma}: «{tarea}» sale como «{pos}» con el botón «{unir}»', n_unir == 1 and pos in t, (n_unir, t[:300]))
        antes = it(pg, "return JSON.stringify(I.E.tareas.find(x => x.id == 'vq-t1'))")
        ok(f'D-N5 {idioma}: ofrecerlo no cambia la tarea (nada se fusiona en silencio)', '"fecha"' not in antes or '"fecha":null' in antes, antes)
        pg.click('#t-falta [data-a="unir"]'); pg.wait_for_timeout(400)
        dlg = pg.evaluate("document.querySelector('#dlg')?.open ? document.querySelector('#dlg').innerText : ''")
        ok(f'D-N5 {idioma}: «Unir» pide confirmar antes de tocar la tarea', len(dlg) > 20 and '"fecha":"2032' not in it(pg, "return JSON.stringify(I.E.tareas.find(x => x.id == 'vq-t1'))"), dlg[:160])
        pg.evaluate("[...document.querySelectorAll('#dlg button')].find(b => b.classList.contains('prim') || /unir|join/i.test(b.innerText))?.click()"); pg.wait_for_timeout(700)
        desp = it(pg, "return JSON.stringify(I.E.tareas.find(x => x.id == 'vq-t1'))")
        ok(f'D-N5 {idioma}: confirmado, la tarea toma la fecha del pendiente (2032-05-07)', '2032-05-07' in desp, desp)
        pg.wait_for_timeout(1500)
        pg.evaluate("document.querySelectorAll('#t-falta details').forEach(d => d.open = true)"); t = pg.inner_text('#t-falta').replace('\xa0', ' ')
        ok(f'D-N5 {idioma}: ya unidos: la tarea ya no es «{pos}» y sale como «lo mismo que tu tarea»', pg.locator('#t-falta [data-posible="vq-t1"]').count() == 0 and pg.locator('#t-falta [data-ligada="vq-t1"]').count() == 1, (pg.locator('#t-falta [data-posible="vq-t1"]').count(), pg.locator('#t-falta [data-ligada="vq-t1"]').count()))
        # una tarea que no es inequívoca no recibe botón
        it(pg, "I.E.tareas.push({ id: 'vq-t2', txt: 'Boleto de tren a Napoles otra vez', hecho: false, dueno: 'osv' }); I.E.tareas.find(x => x.id == 'vq-t1').fecha = null; I.pintar();")
        pg.evaluate("document.querySelectorAll('#t-falta details').forEach(d => d.open = true)")
        ok(f'D-N5 {idioma}: con dos tareas para el mismo tramo no se ofrece «{unir}» (no es inequívoco)', pg.locator('#t-falta [data-a="unir"]').count() == 0, pg.locator('#t-falta [data-a="unir"]').count())
        c.close()
    b.close()
print(f'\n{ok_n} pasan, {fallas} fallan')
sys.exit(1 if fallas else 0)
