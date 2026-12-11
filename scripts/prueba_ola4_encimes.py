# Ola 4 · paquete encimes: barrido permanente de botones pegados, controles y texto encimados, desbordes y contenido tapado.
# Correr SOLO (un navegador a la vez), en demo:  BASE=http://localhost:8785 nice -n 15 python3 scripts/prueba_ola4_encimes.py [--solo-autoprueba]
# Termina con código distinto de 0 si el barrido completo (360 y 412 px, es/en, dos personas, pantallas, diálogos, hojas y avisos)
# deja hallazgos fuera de la lista de exclusiones de scripts/auditoria/barrido_encimes.py.
import importlib.util, os, re, sys, time
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8785')
aqui = os.path.dirname(os.path.abspath(__file__))
esp = importlib.util.spec_from_file_location('barrido_encimes', os.path.join(aqui, 'auditoria', 'barrido_encimes.py'))
B = importlib.util.module_from_spec(esp); esp.loader.exec_module(B)
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:400])
t0 = time.time()
cfg = {'exc': B.EXCLUSIONES}

# 1. El barrido ve lo que dice ver: se plantan defectos a propósito y cada detector debe saltar.
print('Autoprueba de los detectores (defectos plantados)')
PLANTAS = {
    'pegado a línea': "<div class='pl' style='border-bottom:2px solid #000;height:30px'>fila</div><button style='margin:0;display:block;border:2px solid #000;min-height:44px'>Agregar</button>",
    'controles encimados': "<div class='pl' style='position:relative;height:60px'><button style='position:absolute;left:10px;top:0;width:120px;height:44px;border:2px solid #000'>Uno</button><button style='position:absolute;left:60px;top:10px;width:120px;height:44px;border:2px solid #000'>Dos</button></div>",
    'texto pisa texto': "<div class='pl' style='position:relative;height:40px'><span style='position:absolute;left:10px;top:0;font-size:16px'>Primera línea de texto</span><span style='position:absolute;left:30px;top:6px;font-size:16px'>Segunda encima</span></div>",
    'sale del ancho': "<div class='pl' style='white-space:nowrap'><span style='display:inline-block;width:500px'>Texto que se sale de la pantalla</span></div>",
    'sale de su tarjeta': "<div class='pl' style='border:2px solid #000;width:150px;padding:6px;box-shadow:3px 3px 0 #000'><span style='display:inline-block;white-space:nowrap'>Palabralarguísimasincortes</span></div>",
    'texto cortado': "<div class='pl'><span style='display:block;width:60px;overflow:hidden;white-space:nowrap'>Texto largo que se corta sin puntos suspensivos</span></div>",
}
with sync_playwright() as pw:
    nav = pw.chromium.launch()
    ctx, pg = B.abre(nav, BASE, 360, 800, 'osv', 'es')
    B.tab(pg, 'falta')
    for tipo, html in PLANTAS.items():
        pg.evaluate("h => { document.querySelectorAll('.pl-raiz').forEach(e => e.remove()); const d = document.createElement('div'); d.className = 'pl-raiz'; d.innerHTML = h; document.querySelector('#t-falta').prepend(d); }", html)
        r = pg.evaluate(B.JS, cfg)['sal']
        ok(f'detecta «{tipo}» plantado', any(x['tipo'] == tipo for x in r), [x['tipo'] for x in r])
    pg.evaluate("document.querySelectorAll('.pl-raiz').forEach(e => e.remove())")
    # contenido tapado por la barra de pestañas: sin el relleno de abajo, el último botón queda bajo la barra
    pg.evaluate("() => { document.querySelector('#contenido').style.paddingBottom = '0'; document.querySelector('#app').style.paddingBottom = '0'; document.body.style.paddingBottom = '0'; const b = document.createElement('button'); b.className = 'pl-raiz'; b.textContent = 'Último botón'; b.style.cssText = 'display:block;width:100%;min-height:48px'; document.querySelector('#t-falta').appendChild(b); scrollTo(0, 1e7); }")
    pg.wait_for_timeout(200)
    r = pg.evaluate(B.JS_FIN, cfg)['sal']
    ok('detecta contenido tapado por la barra de pestañas (plantado)', any(x['tipo'] == 'tapado al final' for x in r), r)
    # una exclusión deliberada sí calla lo suyo (píldoras dentro de un fieldset) y no calla lo de afuera
    pg.evaluate("document.querySelectorAll('.pl-raiz').forEach(e => e.remove()); scrollTo(0,0)")
    pg.evaluate("() => { const d = document.createElement('div'); d.className = 'pl-raiz'; d.innerHTML = \"<fieldset style='border:0;padding:0;margin:0'><button type='button' style='display:block;margin:0;border:2px solid #000;min-height:44px;width:120px'>A</button><button type='button' style='display:block;margin:-2px 0 0;border:2px solid #000;min-height:44px;width:120px'>B</button></fieldset>\"; document.querySelector('#t-falta').prepend(d); }")
    r = pg.evaluate(B.JS, cfg)
    ok('las píldoras pegadas de un mismo fieldset no se reportan (exclusión «grupo-opciones»)', not any(x['tipo'] == 'controles encimados' and 'fieldset' in x['linea'] + x['control'] for x in r['sal']) and r['excluidos'].get('grupo-opciones', 0) > 0, r)
    ctx.close()

    # 2. Sin el arreglo de ola4_encimes.css, el defecto de «Pendientes» (grupo en dos columnas, botón fuera de la pantalla) se ve.
    print('Sin el CSS de esta ola, Pendientes a 360 px falla; con él, pasa')
    def falta(bloquear):
        c = nav.new_context(viewport={'width': 360, 'height': 800}, service_workers='block', locale='en-US')
        c.add_init_script("localStorage['it27-idioma']='en'; localStorage['it27-bienvenida-osv']='1'")
        p = c.new_page()
        if bloquear: p.route(re.compile(r'.*ola4_encimes\.css.*'), lambda r: r.abort())
        p.goto(f'{BASE}/web/?demo&asistente', wait_until='networkidle'); p.wait_for_selector('#app:not([hidden])'); p.wait_for_timeout(600)
        B.tab(p, 'falta'); p.evaluate(B.JS_ABRIR_DETALLES); p.wait_for_timeout(200)
        r = p.evaluate(B.JS, cfg)['sal']; ancho = p.evaluate('document.documentElement.scrollWidth'); c.close(); return r, ancho
    r0, a0 = falta(True); r1, a1 = falta(False)
    ok('sin el CSS: la página se ensancha y hay botón encimado o fuera de pantalla', a0 > 361 and any(x['tipo'] in ('sale del ancho', 'texto pisa texto') for x in r0), (a0, [x['tipo'] for x in r0]))
    ok('con el CSS: la página mide 360 px y no hay hallazgos en Pendientes', a1 <= 361 and not r1, (a1, r1[:3]))
    nav.close()

# 3. El barrido completo.
if '--solo-autoprueba' in sys.argv:
    print('Barrido completo omitido (--solo-autoprueba)')
else:
    print('Barrido completo: 360 y 412 px · es y en · Teo y Mia · pantallas, diálogos, hojas, avisos')
    res, excl, no_abiertos, n, errores = B.barrer(BASE, (360, 412), log=lambda *a: None)
    tot = B.resumen(res, excl, no_abiertos, n, errores, time.time() - t0)
    ok(f'barrido completo: {n} estados recorridos, 0 hallazgos fuera de las exclusiones', tot == 0, f'{tot} hallazgos')
    ok('ningún error de JavaScript durante el barrido', not errores, errores[:3])
    ok('se logró abrir al menos el 90 % de los estados previstos', n >= 0.9 * (n + len(no_abiertos)), (n, len(no_abiertos)))
print(f'\n{ok_n} comprobaciones pasan, {fallas} fallan, {time.time() - t0:.0f} s')
sys.exit(1 if fallas else 0)
