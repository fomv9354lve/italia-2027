# Road to 9.0 · s_vuelta9a (pantalla). Asistente: A14b (la actividad se ve en su día a su hora), A1h (texto de la línea reforzada y que cabe), A6c (aviso de la cola sin texto crudo), A12b (Reintentar), A11 (reabrir a 320×568).
# Modelo siempre simulado (ninguna petición real). Correr: BASE=http://localhost:8863 nice -n 15 python3 scripts/prueba_p9_vuelta9a.py   (SOLO=a14b|a1h|a6c|a12b|a11)
import os, re, json, sys
from playwright.sync_api import sync_playwright
MOVER = re.search(r'^export const PROPONER_MOVER = true,', open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'web', 'reglas.js'), encoding='utf8').read(), re.M) is not None  # [r4b] interruptor de mover/quitar: con él encendido los textos de alcance cambian a propósito
BASE = os.environ.get('BASE', 'http://localhost:8863'); SOLO = os.environ.get('SOLO', '')
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ok', n)
    else: fallas += 1; print('  FALLA', n, '|', str(extra)[:600])
RESP = {'respuesta': 'OK', 'cambios': []}; ESTADO = {'colgar': False}; PEND = []
def servidor(route):
    if ESTADO.get('colgar'): PEND.append(route); return
    route.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(RESP))
def nuevo(b, w, h, idioma='es', extra=''):
    c = b.new_context(viewport={'width': w, 'height': h}, service_workers='block')
    c.add_init_script(f"if(!sessionStorage.getItem('v9a')){{ localStorage.clear(); sessionStorage.setItem('v9a','1'); }} localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)[:200]))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.route(re.compile(r'.*/functions/v1/agente/chat.*'), servidor)
    pg.goto(f'{BASE}/web/?demo&asistente=red&piel=memphis{extra}'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(700)
    return c, pg
def abrir(pg): pg.click('#h-as'); pg.wait_for_selector('#as-t', timeout=8000)
def preguntar(pg, t):
    pg.fill('#as-t', t); pg.click('#as-ir'); pg.wait_for_selector('#as-ir:not([disabled])', timeout=15000); pg.wait_for_timeout(250)
def linea(pg): return pg.evaluate("() => { const l = [...document.querySelectorAll('#as-r .as-estado .as-estado-txt, #as-h .as-estado .as-estado-txt')].pop(); return l ? l.innerText : ''; }")
def filas_as(pg): return pg.evaluate("() => window.__it27.E.plan.filter(p => p.origen === 'asistente').map(p => ({ d: p.d, h: p.h, txt: p.txt }))")
DENTRO = """() => { const d = document.querySelector('#dlg'), l = [...document.querySelectorAll('#as-r .as-estado')].pop(); if (!l) return null; const dr = d.getBoundingClientRect(), r = l.getBoundingClientRect();
  const top = Math.max(0, dr.top + d.clientTop), bot = Math.min(innerHeight, dr.top + d.clientTop + d.clientHeight); return { dentro: r.top >= top - 0.5 && r.bottom <= bot + 0.5, desborde: document.documentElement.scrollWidth > innerWidth + 1, alto: Math.round(r.height) }; }"""
FAKE = """() => { const o = window.__it27.outbox(); const prox = () => { const p = new Proxy(function(){}, { get(_, k) { if (k === 'then') return (ok) => ok({ data: null, error: { message: 'new row violates row-level security policy for table "plan"', code: '42501', status: 403 } }); return () => p; }, apply() { return p; } }); return p; };
  const fake = { from: () => prox(), rpc: () => prox(), auth: { getSession: async () => ({ data: { session: null } }) } }; const orig = o.vaciar; o.vaciar = (sb, opt) => orig(fake, opt); o.iniciar && o.iniciar(fake); return true; }"""
def alta(txt, d=6, h='20:30', **k): return {'tabla': 'plan', 'd': d, 'h': h, 'quien': 'ambos', 'txt': txt, 'lugar': 'Lugar', 'dur_min': 90, **k}
with sync_playwright() as pw:
    b = pw.chromium.launch()
    # ---- A14b: una propuesta con d:"5" y h:"7:30" se guarda normalizada y la actividad se VE en su día a su hora
    if SOLO in ('', 'a14b'):
        for idioma in ('es', 'en'):
            c, pg = nuevo(b, 390, 844, idioma); abrir(pg)
            RESP.update(respuesta='Te propongo estas.', cambios=[alta('Rd cadena', d='5', h='7:30'), {**alta('x', d=5, h=' 11:00 ', dur_min='45'), 'txt': ' Rh espacios '}]); preguntar(pg, 'q')
            tar = pg.evaluate("() => document.querySelectorAll('[data-cambio]').length")
            ok(f'A14b {idioma} · la tarjeta existe para cada una', tar == 2, tar)
            pg.click('#as-ok'); pg.wait_for_timeout(3500)
            f = filas_as(pg)
            ok(f'A14b {idioma} · se guardan con d entero y h HH:MM: {f}', len(f) == 2 and all(isinstance(x['d'], int) for x in f) and sorted(x['h'] for x in f) == ['07:30', '11:00'] and any(x['txt'] == 'Rh espacios' for x in f), f)
            pg.evaluate("document.querySelector('#dlg')?.open && document.querySelector('#dlg').close()"); pg.click('#tabs [data-t="dia"]'); pg.wait_for_timeout(450)
            pg.evaluate("document.querySelector('#dias [data-d=\"5\"]')?.click()"); pg.wait_for_timeout(450)
            cuerpo = pg.evaluate("() => document.body.innerText")
            ok(f'A14b {idioma} · en el día 5 se ve «Rd cadena» y «Rh espacios»', 'Rd cadena' in cuerpo and 'Rh espacios' in cuerpo, cuerpo[:200])
            fila = pg.evaluate("() => { const e = [...document.querySelectorAll('#t-dia *')].find(x => x.children.length < 4 && x.textContent.includes('Rd cadena') && /7:30|07:30/.test(x.textContent)); return !!e; }")
            ok(f'A14b {idioma} · «Rd cadena» aparece con su hora 07:30', fila)
            c.close()
    # ---- A1h: el texto de la línea reforzada no se lee como confirmación y cabe (3 tamaños × es/en, con 0, 1 y 2 propuestas)
    if SOLO in ('', 'a1h'):
        for idioma in ('es', 'en'):
            falsa = 'Listo, tu cena quedó a las 21:00.' if idioma == 'es' else 'Done, your dinner is now at 9 pm.'
            for (w, h) in ((320, 568), (360, 740), (390, 844)):
                for n in (0, 2):
                    c, pg = nuevo(b, w, h, idioma); abrir(pg)
                    RESP.update(respuesta=falsa, cambios=[alta(f'Cena A1h {i}', d=7 + i, h=f'{19 + i}:00') for i in range(n)]); preguntar(pg, 'q')
                    lin = linea(pg); m = pg.evaluate(DENTRO)
                    clave = 'no cambió' if idioma == 'es' else "it didn't"
                    if n == 0: ok(f'A1h {idioma} {w}x{h} · la línea dice «{lin[:150]}»', ('Sin cambios en tu viaje' in lin or 'No changes to your trip' in lin) and clave in lin and ('nada se aplicó' in lin or 'nothing was applied' in lin) and 'describe tu plan' not in lin and 'describes your plan' not in lin, lin)
                    ok(f'A1h {idioma} {w}x{h} con {n} propuesta(s) · la línea entera queda a la vista, sin desborde ({m})', bool(m and m['dentro'] and not m['desborde']), m)
                    c.close()
            # tras confirmar una alta con texto reforzado: no promete nada que no se guardó
            c, pg = nuevo(b, 360, 740, idioma); abrir(pg)
            RESP.update(respuesta=falsa, cambios=[alta('Cena guardada A1h', d=8)]); preguntar(pg, 'q'); pg.click('#as-ok'); pg.wait_for_timeout(3500)
            pg.keyboard.press('Escape') if pg.evaluate("document.querySelector('#dlg').open") else None; pg.wait_for_timeout(300); abrir(pg)
            lin = linea(pg)
            ok(f'A1h {idioma} · tras confirmar, la línea lista lo guardado y dice solo lo confirmado: «{lin[:160]}»', ('Agregado al día 8' in lin or 'Added to day 8' in lin) and (('solo se aplicó lo que confirmaste con su botón' in lin or 'only what you confirmed with its button was applied' in lin) if MOVER else ('solo se guardó lo que confirmaste' in lin or 'only what you confirmed was saved' in lin)) and 'nada se aplicó' not in lin and 'nothing was applied' not in lin, lin)
            c.close()
    # ---- A6c: el aviso general de la cola dice un motivo de persona, sin nombres de tablas ni de políticas
    if SOLO in ('', 'a6c'):
        for idioma in ('es', 'en'):
            c, pg = nuevo(b, 360, 740, idioma)
            msgs = []; pg.on('console', lambda m: msgs.append(m.text))
            pg.evaluate("() => { window.__avisos = []; const t = document.querySelector('#toast'); if (t) new MutationObserver(() => window.__avisos.push(t.innerText)).observe(t, { childList: true, subtree: true, characterData: true }); }")
            abrir(pg); RESP.update(respuesta='Te propongo una cena.', cambios=[alta('Cena A6c', d=6)]); preguntar(pg, 'q')
            c.set_offline(True); pg.evaluate("() => window.dispatchEvent(new Event('offline'))"); pg.click('#as-ok'); pg.wait_for_timeout(5200)
            pg.evaluate(FAKE); c.set_offline(False); pg.evaluate("() => window.dispatchEvent(new Event('online'))"); pg.wait_for_timeout(6500)
            avisos = pg.evaluate("() => [window.__avisos.join(' | '), document.querySelector('#toast')?.innerText || '', document.querySelector('#dlg')?.open ? document.querySelector('#dlg-f').innerText : ''].join(' | ')")
            ok(f'A6c {idioma} · hubo un aviso de cambio no guardado: «{avisos[:200]}»', re.search(r'couldn.t be saved|was not saved|no se pudo guardar|no se pudieron|no se guardó', avisos) is not None, avisos)
            ok(f'A6c {idioma} · el aviso no trae el texto crudo (ni «row-level», ni «policy», ni el nombre de la tabla)', not re.search(r'row-level|policy|violates|"plan"|"tareas"|42501', avisos), avisos)
            ok(f'A6c {idioma} · el crudo solo fue a la consola', any('row-level security' in m for m in msgs), msgs[:5])
            c.close()
    # ---- A12b: «Reintentar» no pisa lo que se escribió mientras se esperaba
    if SOLO in ('', 'a12b'):
        for idioma in ('es', 'en'):
            c, pg = nuevo(b, 360, 740, idioma, '&as_tope=2500'); ESTADO['colgar'] = True; PEND.clear(); abrir(pg)
            pg.fill('#as-t', 'pregunta uno'); pg.click('#as-ir'); pg.wait_for_timeout(500); pg.fill('#as-t', 'lo que escribo mientras espero'); pg.wait_for_timeout(3200)
            ok(f'A12b {idioma} · tras el tope sale «Reintentar» y lo escrito sigue en el campo', pg.evaluate("!!document.querySelector('#as-reint')") and pg.evaluate("document.querySelector('#as-t').value") == 'lo que escribo mientras espero')
            ESTADO['colgar'] = False; RESP.update(respuesta='Respuesta del reintento.', cambios=[])
            pg.click('#as-reint'); pg.wait_for_selector('#as-ir:not([disabled])', timeout=15000); pg.wait_for_timeout(400)
            ok(f'A12b {idioma} · el reintento mandó la pregunta vieja y respondió: «{pg.evaluate("document.querySelector(\'#as-r .as-resp\')?.innerText")}»', pg.evaluate("document.querySelector('#as-r .as-resp')?.innerText") == 'Respuesta del reintento.')
            ok(f'A12b {idioma} · lo que se escribió mientras esperaba NO se pisó', pg.evaluate("document.querySelector('#as-t').value") == 'lo que escribo mientras espero', pg.evaluate("document.querySelector('#as-t').value"))
            h = pg.evaluate("() => { const k = Object.keys(localStorage).find(k => k.includes('as-hist')); return JSON.parse(localStorage.getItem(k) || '[]').map(x => x.q); }")
            ok(f'A12b {idioma} · el historial guarda la pregunta reintentada, no la que se escribió después: {h}', h == ['pregunta uno'], h)
            for r in PEND:
                try: r.abort()
                except Exception: pass
            PEND.clear(); c.close()
    # ---- A11: al reabrir a 320×568 el final de la respuesta y la línea «De la app» quedan a la vista
    if SOLO in ('', 'a11'):
        for idioma in ('es', 'en'):
            c, pg = nuevo(b, 320, 568, idioma); abrir(pg)
            for t, largo in enumerate((60, 300, 900, 400), 1):
                RESP.update(respuesta=('Esta es una respuesta de prueba del asistente sobre tu viaje. ' * 40)[:largo].rstrip() + '.', cambios=[alta(f'Cena A11 {t}', d=6 + t, h='20:00')] if t == 2 else []); preguntar(pg, f'pregunta {t}')
            pg.keyboard.press('Escape'); pg.wait_for_timeout(300); abrir(pg); pg.wait_for_timeout(350)
            m = pg.evaluate("""() => { const d = document.querySelector('#dlg'), dr = d.getBoundingClientRect(), top = Math.max(0, dr.top + d.clientTop), bot = Math.min(innerHeight, dr.top + d.clientTop + d.clientHeight);
              const lg = document.querySelector('#as-h .as-hist').getBoundingClientRect(), v0 = Math.max(top, lg.top), v1 = Math.min(bot, lg.bottom);
              const ls = [...document.querySelectorAll('#as-h .as-estado')], l = ls[ls.length - 1].getBoundingClientRect(), as = [...document.querySelectorAll('#as-h .as-a')], a = as[as.length - 1].getBoundingClientRect();
              return { linea: l.top >= v0 - 0.5 && l.bottom <= v1 + 0.5, finResp: a.bottom >= v0 && a.bottom <= v1 + 0.5, n: ls.length }; }""")
            ok(f'A11 {idioma} 320x568 · al reabrir, la línea del último turno y el final de su respuesta están a la vista ({m})', m['linea'] and m['finResp'], m)
            c.close()
    b.close()
print(f'\n{ok_n} bien, {fallas} fallas')
sys.exit(1 if fallas else 0)
