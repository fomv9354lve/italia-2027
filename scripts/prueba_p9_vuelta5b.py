# Road to 9.0 · vuelta 5b · pantalla de Eat en la demo (es y en, Teo y Mia): P2-4 votación con lugares cerrados ese día y P3 carrera de «los dos aceptan».
#   BASE=http://localhost:8843 nice -n 15 python3 scripts/prueba_p9_vuelta5b.py
# Cada caso dice qué texto sale, qué botones hay y qué pasa al pulsarlos. Un clic forzado sobre un lugar que la pantalla NO ofrece no decide y no llega al servidor
# (sale el aviso «Ese lugar no se puede elegir ahora»). Lo que sí se ofrece decide, y la RPC de la demo usa la misma función de resultado que la pantalla.
import os, re, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8843')
RELOJ = '2032-04-20T12:00:00'
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:600])
def abrir(b, idioma, yo):
    c = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block'); c.clock.set_fixed_time(RELOJ)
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
def forzar(pg, lugar):
    pg.evaluate("""(lugar) => { const s = document.querySelector('#t-comer .slot'); const b = document.createElement('button'); b.dataset.acc = 'elegir'; b.dataset.lugar = lugar; b.dataset.slot = 'x9'; s.appendChild(b); b.click(); }""", lugar)
    pg.wait_for_timeout(1500)
DOS = lambda *ls: [(r, l, 'si') for r in ('osv', 'lau') for l in ls]
def V(rol, *ls, valor='si'): return [(rol, l, valor) for l in ls]
# (nombre, kw, turno_para(yo)->str|None, frases es/en que debe decir, botones esperados por persona {osv: [...], lau: [...]}, liga a Día, hay «Sugerir otro lugar»)
CERRADO_RES = ('el lugar que salió del voto está cerrado ese día', 'the place that came out of the vote is closed that day')
CERRADO_EMP = ('los lugares empatados están cerrados ese día', 'the places that tied are closed that day')
CASOS = [
  ('coincidencia en cerrado', dict(votos=DOS('l1') + V('osv', 'l2'), cerrados=('l1',)), None, CERRADO_RES, {'osv': [], 'lau': []}, True, False),
  ('empate con uno cerrado · turno de Teo', dict(votos=DOS('l1', 'l2'), cerrados=('l1',)), 'osv', ('uno de los lugares empatados está cerrado ese día', 'one of the tied places is closed that day'), {'osv': ['l2'], 'lau': []}, False, True),
  ('empate con uno cerrado · turno de Mia', dict(votos=DOS('l1', 'l2'), cerrados=('l1',)), 'lau', ('uno de los lugares empatados está cerrado ese día', 'one of the tied places is closed that day'), {'osv': [], 'lau': ['l2']}, False, True),
  ('empate con uno cerrado · sin turno acordado', dict(votos=DOS('l1', 'l2'), cerrados=('l1',)), None, ('no han acordado quién elige primero', "haven't agreed who chooses first"), {'osv': [], 'lau': ['l3']}, False, True),
  ('empate con todos los empatados cerrados', dict(votos=DOS('l1', 'l2'), cerrados=('l1', 'l2')), 'osv', CERRADO_EMP, {'osv': [], 'lau': []}, True, False),
  ('uno propone, el otro acepta, sobre un cerrado', dict(votos=V('osv', 'l1') + V('lau', 'l2'), cerrados=('l1',)), None, ('está cerrado ese día, así que no se puede aceptar', 'is closed that day, so it can\'t be accepted'), {'osv': ['l2'], 'lau': ['l3']}, False, True),
  ('el cerrado está vetado', dict(votos=V('osv', 'l2') + V('lau', 'l1', valor='veto') + V('lau', 'l2'), cerrados=('l1',)), None, ('porque a los dos les gusta', 'because you both gave it a'), {'osv': ['l2'], 'lau': ['l2']}, False, True),
  ('todos cerrados, sin coincidencia', dict(votos=V('osv', 'l1') + V('lau', 'l2'), cerrados=('l1', 'l2', 'l3')), None, ('todas las opciones están cerradas ese día', 'every option is closed that day'), {'osv': [], 'lau': []}, False, True),
  ('todos cerrados, con coincidencia', dict(votos=DOS('l1'), cerrados=('l1', 'l2', 'l3')), None, CERRADO_RES, {'osv': [], 'lau': []}, True, False),
  ('control: sin cerrados, coincidencia', dict(votos=DOS('l1'), cerrados=()), None, ('porque a los dos les gusta', 'because you both gave it a'), {'osv': ['l1'], 'lau': ['l1']}, False, True),
]
# RAPIDO=1: solo es, solo Teo y tres casos (para comparar contra la base sin esperar los ~8 minutos de la corrida completa).
RAPIDO = os.environ.get('RAPIDO') == '1'
if RAPIDO: CASOS = [CASOS[0], CASOS[4], CASOS[5]]
with sync_playwright() as pw:
    b = pw.chromium.launch()
    print('P2-4 · votación con lugares cerrados: texto, botones y lo que pasa al pulsar (Teo = osv, Mia = lau; es y en)')
    for idioma in (('es',) if RAPIDO else ('es', 'en')):
        for yo, nom in ((('osv', 'Teo'),) if RAPIDO else (('osv', 'Teo'), ('lau', 'Mia'))):
            c, pg = abrir(b, idioma, yo)
            for nombre, kw, turno, frases, esp, liga_dia, sugerir in CASOS:
                kw2 = dict(kw); kw2['turno'] = turno
                sembrar(pg, **kw2)
                t = texto(pg).lower(); frase = frases[0 if idioma == 'es' else 1]
                ok(f'{idioma} {nom} · {nombre}: dice «{frase}»', frase in t, t[:500])
                bt = botones(pg)
                ok(f'{idioma} {nom} · {nombre}: botones de decidir/aceptar {esp[yo]}', sorted(bt) == sorted(esp[yo]), (bt, t[:300]))
                ok(f'{idioma} {nom} · {nombre}: ' + ('ofrece «Planearla desde Día»' if liga_dia else 'no manda a Día'), hay(pg, 'dia') == liga_dia)
                ok(f'{idioma} {nom} · {nombre}: ' + ('sigue ofreciendo «Sugerir otro lugar»' if sugerir else 'no ofrece «Sugerir» (el servidor no podría usarlo)'), hay(pg, 'proponer') == sugerir)
                cerrados = kw.get('cerrados', ())
                for l in ('l1', 'l2', 'l3'):
                    if l not in esp[yo]:
                        forzar(pg, l); st = estado(pg)
                        ok(f'{idioma} {nom} · {nombre}: clic forzado en {l} (no ofrecido) no decide ({st})', st == ['abierto', None], st)
                        sembrar(pg, **kw2)
                for l in esp[yo]:
                    ok(f'{idioma} {nom} · {nombre}: {l} ofrecido no es un lugar cerrado', l not in cerrados)
                    pg.evaluate("(l) => document.querySelector('#t-comer .slot [data-acc=\"elegir\"][data-lugar=\"' + l + '\"]').click()", l); pg.wait_for_timeout(1800)
                    st = estado(pg); dlg = pg.evaluate("document.querySelector('#dlg')?.open ? document.querySelector('#dlg').innerText : ''")
                    ok(f'{idioma} {nom} · {nombre}: pulsar {l} decide ese lugar y la RPC de la demo (misma función) no lo rechaza ({st})', st == ['elegido', l] and not dlg, (st, dlg[:120]))
                    sembrar(pg, **kw2)
            ok(f'{idioma} {nom}: sin errores de la página', not pg.errs, pg.errs)
            c.close()
    print('P3 · dos aceptan a la vez: quien pierde ve lo que de verdad quedó decidido')
    for idioma in (('es',) if RAPIDO else ('es', 'en')):
        c, pg = abrir(b, idioma, 'lau')
        sembrar(pg, votos=DOS('l1'), cerrados=())
        pg.evaluate("__it27.carreraDemo = { x9: 'l2' }")
        pg.evaluate("document.querySelector('#t-comer .slot [data-acc=\"elegir\"][data-lugar=\"l1\"]').click()"); pg.wait_for_timeout(2500)
        st = estado(pg); t = pg.inner_text('#toast') if pg.query_selector('#toast') else pg.inner_text('body')
        esperado = 'Ya estaba decidido: se eligió Lugar Dos' if idioma == 'es' else 'It was already decided: Lugar Dos was chosen'
        ok(f'{idioma} carrera: la pantalla muestra lo decidido (Lugar Dos), no lo que Mia eligió ({st})', st == ['elegido', 'l2'], st)
        ok(f'{idioma} carrera: lo dice («{esperado}») y no dice «Decidido»', esperado in t.replace('\xa0', ' ') and not re.search(r'\bDecidido\.|\bDecided\.', t), t[:300])
        sembrar(pg, votos=DOS('l1'), cerrados=())
        pg.evaluate("document.querySelector('#t-comer .slot [data-acc=\"elegir\"][data-lugar=\"l1\"]').click()"); pg.wait_for_timeout(2500)
        st = estado(pg); t = pg.inner_text('#toast') if pg.query_selector('#toast') else pg.inner_text('body')
        ok(f'{idioma} carrera: control sin carrera, decide l1 y dice «Decidido» ({st})', st == ['elegido', 'l1'] and re.search(r'Decidido\.|Decided\.', t), (st, t[:200]))
        c.close()
    print('D-R2 · la RPC directa (gancho rpcCola) sobre un lugar cerrado: no decide, revierte y dice el motivo; tras recargar no queda nada a medias')
    for idioma in (('es',) if RAPIDO else ('es', 'en')):
        c, pg = abrir(b, idioma, 'osv')
        for nombre, kw in (('coincidencia en cerrado', dict(votos=DOS('l1'), cerrados=('l1',))), ('salida: Mia puso el cerrado y Teo lo acepta', dict(votos=V('osv', 'l2') + V('lau', 'l1'), cerrados=('l1',))),
                           ('empate con el cerrado, con turno de Teo', dict(votos=DOS('l1', 'l2'), cerrados=('l1',), turno='osv'))):
            sembrar(pg, **kw)
            pg.evaluate("""() => { const I = __it27; I.rpcCola('elegir_slot', { p_slot: 'x9', p_lugar: 'l1' }, () => I.cambio({ table: 'slots', eventType: 'UPSERT', new: { ...I.E.slots.find(x => x.id == 'x9'), estado: 'elegido', elegido: 'l1', decidido_por: 'osv' } })); }""")
            pg.wait_for_timeout(2500)
            st = estado(pg); dlg = pg.evaluate("document.querySelector('#dlg')?.open ? document.querySelector('#dlg').innerText : ''").lower()
            frase = 'cerrado ese día' if idioma == 'es' else 'closed that day'
            ok(f'{idioma} D-R2 {nombre}: la RPC directa no decide y revierte lo optimista ({st})', st == ['abierto', None], st)
            ok(f'{idioma} D-R2 {nombre}: el motivo se ve («{frase}»)', frase in dlg, dlg[:200])
            dec = pg.evaluate("__it27.E.slots.find(x => x.id == 'x9').decidido_por ?? null")
            ok(f'{idioma} D-R2 {nombre}: no quedó turno gastado (decidido_por vacío)', dec is None, dec)
            pg.evaluate("document.querySelector('#dlg')?.open && document.querySelector('#dlg').close()")
            pg.click('#tabs [data-t="dia"]'); pg.wait_for_timeout(300); pg.click('#tabs [data-t="comer"]'); pg.wait_for_timeout(500)
            t = texto(pg).lower()
            ok(f'{idioma} D-R2 {nombre}: al volver a la pestaña sigue abierto y sin «elegido»/«decidido» a medias', estado(pg) == ['abierto', None] and 'chosen, needs a booking' not in t and 'elegido, falta reservar' not in t, (estado(pg), t[:200]))
        c.close()
    b.close()
print(f'{ok_n} de {ok_n + fallas} pruebas pasaron'); sys.exit(1 if fallas else 0)
