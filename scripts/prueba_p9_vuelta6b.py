# Road to 9.0 · vuelta 6b · P2-N1: pantalla de Eat en la demo cuando el voto cae en un lugar cerrado ese día: «volver a votar» con las dos firmas (es y en, Teo y Mia, 360 y 390 px).
#   BASE=http://localhost:8848 nice -n 15 python3 scripts/prueba_p9_vuelta6b.py
# La demo no comparte estado entre las dos personas: la firma del otro se simula escribiendo slots.desbloqueo, como la dejaría releer el servidor.
import os, re, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8848')
RELOJ = '2032-04-20T12:00:00'
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:600])
def abrir(b, idioma, yo, ancho=390):
    c = b.new_context(viewport={'width': ancho, 'height': 844}, service_workers='block'); c.clock.set_fixed_time(RELOJ)
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)[:200]))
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
with sync_playwright() as pw:
    b = pw.chromium.launch()
    print('P2-N1 · callejón del lugar cerrado: «volver a votar» con dos firmas (Teo = osv, Mia = lau; es y en; 360 y 390 px)')
    for ancho in (360, 390):
      for idioma in ('es', 'en'):
        for yo in ('osv', 'lau'):
            otro = 'lau' if yo == 'osv' else 'osv'; nom, nomo = NOM[yo], NOM[otro]; T = SI_ES[idioma]; P = f'{ancho}px {idioma} {nom}'
            c, pg = abrir(b, idioma, yo, ancho)
            # 1. coincidencia en un lugar cerrado
            sembrar(pg, votos=DOS('l1'), cerrados=('l1',)); t = texto(pg)
            ok(f'{P} · coincidencia en cerrado: dice cuál es el problema y ofrece «{T["vota"]}»', ('cerrado' in t.lower() or 'closed' in t.lower()) and T['vota'] in t and hay(pg, 'desbloquear'), t[:300])
            ok(f'{P} · y mantiene «{T["dia"]}», sin botones de decidir ni retirar', T['dia'] in t and hay(pg, 'dia') and not hay(pg, 'elegir') and not hay(pg, 'retirar_reabrir') and not hay(pg, 'proponer'))
            ok(f'{P} · el estado inicial lo dice a las dos personas («{T["libre"]}»)', T['libre'] in t, t[:300])
            ok(f'{P} · cabe en la pantalla (sin desborde)', sin_desborde(pg))
            pg.click('#t-comer .slot [data-acc="desbloquear"]'); pg.wait_for_timeout(1500); t = texto(pg); st = slot(pg)
            ok(f'{P} · mi firma sola no reabre ({st})', st[0] == 'abierto' and st[1] == 1 and st[2].get(yo) is True and not st[2].get(otro), st)
            ok(f'{P} · el estado visible dice «{T["mia"].format(o=nomo)}» y ofrece retirar', T['mia'].format(o=nomo) in t and hay(pg, 'retirar_reabrir') and not hay(pg, 'desbloquear'), t[:400])
            pg.click('#t-comer .slot [data-acc="retirar_reabrir"]'); pg.wait_for_timeout(1500); t = texto(pg); st = slot(pg)
            ok(f'{P} · retirar mi firma la quita y vuelve a ofrecer «{T["vota"]}» ({st})', st[2].get(yo) is False and T['vota'] in t and hay(pg, 'desbloquear') and not hay(pg, 'retirar_reabrir'), (st, t[:300]))
            # la firma del otro se ve y la mía cierra el trato
            firmas(pg, {otro: True}); t = texto(pg)
            ok(f'{P} · veo la firma del otro: «{T["suya"].format(o=nomo)}»', T['suya'].format(o=nomo) in t, t[:400])
            pg.click('#t-comer .slot [data-acc="desbloquear"]'); pg.wait_for_timeout(1800); t = texto(pg); st = slot(pg)
            ok(f'{P} · con las dos firmas se reabre en la ronda 2, firmas limpias ({st})', st[0] == 'abierto' and st[1] == 2 and st[2] == {}, st)
            ok(f'{P} · en la ronda nueva no queda el aviso del callejón y se puede votar otra vez', 'cerrado ese día, así que no se puede decidir' not in t and 'closed that day, so it can' not in t and not hay(pg, 'desbloquear') and hay(pg, 'enviar'), t[:400])
            ok(f'{P} · sin votos de la ronda nueva', pg.evaluate("__it27.E.votos.filter(v => v.slot_id == 'x9' && (v.ronda || 1) == 2).length") == 0)
            # al recargar no queda nada a medias
            pg.reload(); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(900)
            ok(f'{P} · tras recargar no queda el slot de prueba ni un diálogo a medias', pg.evaluate("!__it27.E.slots.some(x => x.id == 'x9') && !document.querySelector('#dlg')?.open"))
            # 2. empate con todos cerrados
            sembrar(pg, votos=DOS('l1', 'l2'), cerrados=('l1', 'l2'), turno='osv'); t = texto(pg)
            ok(f'{P} · empate con todos cerrados: también ofrece «{T["vota"]}»', hay(pg, 'desbloquear') and T['vota'] in t and sin_desborde(pg), t[:300])
            # 3. sin callejón: no hay botón y un clic forzado no reabre
            for nombre, kw in (('empate con uno abierto', dict(votos=DOS('l1', 'l2'), cerrados=('l1',), turno='osv')), ('coincidencia en un lugar abierto', dict(votos=DOS('l1'), cerrados=())), ('coincidencia en abierto con otro cerrado', dict(votos=DOS('l2'), cerrados=('l1',)))):
                sembrar(pg, **kw)
                ok(f'{P} · {nombre}: no aparece «{T["vota"]}» ni el aviso', not hay(pg, 'desbloquear') and not hay(pg, 'retirar_reabrir') and T['vota'] not in texto(pg))
                forzar(pg, 'desbloquear'); st = slot(pg); tt = pg.inner_text('#toast') if pg.query_selector('#toast') else ''
                ok(f'{P} · {nombre}: un clic forzado no reabre, no firma y avisa ({st})', st[0] == 'abierto' and st[1] == 1 and st[2] == {} and T['toast'] in tt.replace('\xa0', ' '), (st, tt[:200]))
            ok(f'{P}: sin errores de la página', not pg.errs, pg.errs)
            c.close()
    b.close()
print(f'\n{ok_n} de {ok_n + fallas}'); sys.exit(1 if fallas else 0)
