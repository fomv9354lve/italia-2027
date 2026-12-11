# Certificación ola 3 · CARGA Y FLUIDEZ en demo, a 390x844. Mide, sin inventar umbrales, y reporta los números:
#   · tiempo hasta que #app es visible, y hasta que el plan del día está pintado (primera actividad en #dia);
#   · peso de JavaScript y CSS (transferido por red y tamaño descomprimido);
#   · tiempo de cambiar de pestaña y de cambiar de día (clic hasta el siguiente cuadro pintado);
# en cuatro condiciones: SIN caché (contexto nuevo, primera visita) y CON caché del service worker (segunda visita), cada una con red normal
# (localhost, sin límite) y con red lenta simulada por CDP (perfil «Fast 3G» de DevTools: 1.6 Mbps bajada x 0.9, 750 kbps subida x 0.9, 562.5 ms de latencia).
# Solo se marca ✗ lo que pase de 3 s en red NORMAL; la red lenta se reporta como dato.
# Limitación honesta: la emulación CDP de red afecta a la página, no a lo que descarga el service worker por su cuenta; y el servidor local no comprime
# (http.server), así que el «transferido» aquí es el tamaño sin comprimir: en un hosting con gzip/brotli sería menor.
# Correr solo: nice -n 15 python3 scripts/prueba_cert_carga.py "$PWD"       (BASE=http://localhost:8775, REPS=3)
import json, os, statistics, sys, time
CACHE_SW = __import__('re').search(r"it27-v\d+", open(__import__('os').path.join(__import__('os').path.dirname(__import__('os').path.abspath(__file__)), '..', 'web', 'sw.js'), encoding='utf-8').read()).group(0)  # la versión de caché se lee de web/sw.js: la prueba no se queda atrás cuando sube
from playwright.sync_api import sync_playwright
RAIZ = sys.argv[1] if len(sys.argv) > 1 else os.getcwd()
BASE = os.environ.get('BASE', 'http://localhost:8775'); REPS = int(os.environ.get('REPS', '3'))
EVID = os.path.join(RAIZ, 'evidencia_cert'); os.makedirs(EVID, exist_ok=True)
UMBRAL_MS = 3000
ok = fallas = 0; HALLAZGOS = []; TABLA = []
def chk(n, c, extra=''):
    global ok, fallas
    if c: ok += 1; print('  ✓', n)
    else: fallas += 1; HALLAZGOS.append(n); print('  ✗', n, '|', str(extra)[:300])
INIT = """
localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'; localStorage['it27-idioma']='en';
(() => {
  const vis = e => { if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !e.hidden && getComputedStyle(e).visibility !== 'hidden'; };
  const mira = () => {
    const t = performance.now();
    if (window.__t_app === undefined && vis(document.querySelector('#app'))) window.__t_app = t;
    if (window.__t_plan === undefined && window.__t_app !== undefined && document.querySelector('#dia .hj-nombre') && vis(document.querySelector('#dia'))) window.__t_plan = t;
    if (window.__t_plan === undefined || window.__t_app === undefined) requestAnimationFrame(mira);
  };
  requestAnimationFrame(mira);
})();
"""
LENTA = {'offline': False, 'downloadThroughput': int(1.6 * 1024 * 1024 / 8 * 0.9), 'uploadThroughput': int(750 * 1024 / 8 * 0.9), 'latency': 562.5}
def pesos(pg):
    return pg.evaluate("""() => { const r = {js: {t: 0, d: 0, n: 0}, css: {t: 0, d: 0, n: 0}};
      for (const e of performance.getEntriesByType('resource')) { const u = e.name.split('?')[0]; const k = /\\.(m?js)$/.test(u) ? 'js' : /\\.css$/.test(u) ? 'css' : null; if (!k) continue;
        r[k].t += e.transferSize || 0; r[k].d += e.decodedBodySize || 0; r[k].n += 1; }
      return r; }""")
def mide_interaccion(pg, selector, valores, listo_js, rep=5):
    ms = []
    for i in range(rep):
        v = valores[i % len(valores)]
        t = pg.evaluate("""async ([sel, v, listo]) => { const b = document.querySelector(sel.replace('%', v)); const t0 = performance.now(); b.click();
            await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); const dt = performance.now() - t0;
            const ok = new Function('v', 'return ' + listo)(v); return { dt, ok }; }""", [selector, v, listo_js])
        pg.wait_for_timeout(150); ms.append(round(t['dt'], 1))
    return ms
def una_medida(b, nombre, lenta, calida, estado):
    """Una pasada completa. Frío = contexto nuevo. Cálido = el mismo contexto ya visitado (service worker y caché listos)."""
    if calida and estado.get('ctx') is None:
        estado['ctx'] = b.new_context(viewport={'width': 390, 'height': 844}, locale='en-US', has_touch=True, is_mobile=True); estado['ctx'].add_init_script(INIT)
        pg0 = estado['ctx'].new_page(); pg0.goto(f'{BASE}/web/?demo&asistente'); pg0.wait_for_selector('#app:not([hidden])', timeout=60000)
        pg0.wait_for_function("navigator.serviceWorker.controller", timeout=30000); pg0.wait_for_function("caches.open('" + CACHE_SW + "').then(c => c.keys()).then(k => k.length > 40)", timeout=60000); pg0.wait_for_timeout(1500); pg0.close()
    ctx = estado['ctx'] if calida else b.new_context(viewport={'width': 390, 'height': 844}, locale='en-US', has_touch=True, is_mobile=True)
    if not calida: ctx.add_init_script(INIT)
    pg = ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    cdp = ctx.new_cdp_session(pg); cdp.send('Network.enable')
    bytes_cdp = {'js': 0, 'css': 0}; tipos = {}
    cdp.on('Network.responseReceived', lambda e: tipos.__setitem__(e['requestId'], e.get('type')))
    def fin(e):
        t = tipos.get(e['requestId'])
        if t == 'Script': bytes_cdp['js'] += e['encodedDataLength']
        elif t == 'Stylesheet': bytes_cdp['css'] += e['encodedDataLength']
    cdp.on('Network.loadingFinished', fin)
    if lenta: cdp.send('Network.emulateNetworkConditions', LENTA)
    t0 = time.time(); pg.goto(f'{BASE}/web/?demo&asistente', wait_until='commit')
    pg.wait_for_function("window.__t_plan !== undefined", timeout=180000)
    t_app, t_plan = pg.evaluate("[window.__t_app, window.__t_plan]")
    pg.wait_for_timeout(1500 if not lenta else 4000)
    w = pesos(pg)
    if lenta: cdp.send('Network.emulateNetworkConditions', {'offline': False, 'downloadThroughput': -1, 'uploadThroughput': -1, 'latency': 0})  # las interacciones se miden sin límite de red
    tabs = mide_interaccion(pg, '#tabs [data-t="%"]', ['falta', 'comer', 'gastos', 'mas', 'dia'], "document.querySelector('#t-' + v) && !document.querySelector('#t-' + v).hidden")
    pg.click('#tabs [data-t="dia"]'); pg.wait_for_timeout(300)
    dias = mide_interaccion(pg, '#dias [data-d="%"]', [4, 5, 6, 7, 3, 12, 18, 3], "+document.querySelector('#dias .on').dataset.d === v", rep=8)
    r = {'nombre': nombre, 't_app': round(t_app), 't_plan': round(t_plan), 'js_red_kb': round(bytes_cdp['js'] / 1024), 'css_red_kb': round(bytes_cdp['css'] / 1024),
         'js_total_kb': round(w['js']['d'] / 1024), 'css_total_kb': round(w['css']['d'] / 1024), 'js_n': w['js']['n'], 'css_n': w['css']['n'],
         'js_transfer_perf_kb': round(w['js']['t'] / 1024), 'css_transfer_perf_kb': round(w['css']['t'] / 1024),
         'pestana_ms': statistics.median(tabs), 'pestana_max': max(tabs), 'dia_ms': statistics.median(dias), 'dia_max': max(dias), 'errores': errs[:2]}
    if not calida: ctx.close()
    else: pg.close()
    return r
with sync_playwright() as p:
    b = p.chromium.launch()
    CASOS = [('A sin caché · red normal', False, False), ('B con caché del service worker · red normal', False, True),
             ('C sin caché · red lenta (Fast 3G)', True, False), ('D con caché del service worker · red lenta (Fast 3G)', True, True)]
    RESUMEN = {}
    for (nombre, lenta, calida) in CASOS:
        print(f'\n{nombre}')
        estado = {'ctx': None}; reps = []
        for i in range(REPS if not lenta else max(2, REPS - 1)):
            r = una_medida(b, nombre, lenta, calida, estado); reps.append(r)
            print(f"  corrida {i + 1}: #app {r['t_app']} ms · plan del día {r['t_plan']} ms · JS red {r['js_red_kb']} KB (total {r['js_total_kb']} KB en {r['js_n']} archivos) · CSS red {r['css_red_kb']} KB (total {r['css_total_kb']} KB en {r['css_n']}) · pestaña {r['pestana_ms']} ms (máx {r['pestana_max']}) · día {r['dia_ms']} ms (máx {r['dia_max']})" + (f" · ERRORES {r['errores']}" if r['errores'] else ''))
        if estado['ctx']: estado['ctx'].close()
        med = lambda k: statistics.median([x[k] for x in reps])
        RESUMEN[nombre] = {k: med(k) for k in ['t_app', 't_plan', 'js_red_kb', 'css_red_kb', 'js_total_kb', 'css_total_kb', 'pestana_ms', 'dia_ms']}; RESUMEN[nombre]['max_pestana'] = max(x['pestana_max'] for x in reps); RESUMEN[nombre]['max_dia'] = max(x['dia_max'] for x in reps); RESUMEN[nombre]['max_t_plan'] = max(x['t_plan'] for x in reps)
        if not lenta:
            chk(f'{nombre}: #app visible en menos de {UMBRAL_MS} ms (mediana {med("t_app")} ms)', med('t_app') < UMBRAL_MS, reps)
            chk(f'{nombre}: plan del día pintado en menos de {UMBRAL_MS} ms (mediana {med("t_plan")} ms, peor {RESUMEN[nombre]["max_t_plan"]})', med('t_plan') < UMBRAL_MS, reps)
            chk(f'{nombre}: cambiar de pestaña en menos de {UMBRAL_MS} ms (mediana {med("pestana_ms")} ms, peor {RESUMEN[nombre]["max_pestana"]})', RESUMEN[nombre]['max_pestana'] < UMBRAL_MS, reps)
            chk(f'{nombre}: cambiar de día en menos de {UMBRAL_MS} ms (mediana {med("dia_ms")} ms, peor {RESUMEN[nombre]["max_dia"]})', RESUMEN[nombre]['max_dia'] < UMBRAL_MS, reps)
        chk(f'{nombre}: sin errores de JavaScript', not any(x['errores'] for x in reps), [x['errores'] for x in reps])
    b.close()
print('\nRESUMEN (medianas; ms y KB)')
print(json.dumps(RESUMEN, indent=1, ensure_ascii=False))
json.dump(RESUMEN, open(f'{EVID}/carga_resumen.json', 'w'), indent=1, ensure_ascii=False)
print(f'\n{ok} pasan, {fallas} fallan de {ok + fallas}')
for h in HALLAZGOS: print('  HALLAZGO:', h)
sys.exit(1 if fallas else 0)
