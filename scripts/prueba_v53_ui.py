# v53 · paquete UI, en el navegador (demo `?demo` y `?demo&yo=lau`, reloj fijo 2032-04-20, sin red).
# Cubre: UX-01 (Guardar siempre a la vista a 390x440, lo opcional plegado), UX-02 (tira de días: una parada, flechas, foco al contenido),
# UX-04 (ficha sin filas vacías ni botón deshabilitado), UX-03 (Eat dice «sin verificar» una vez), ASI-06 (el campo del asistente no brinca),
# ASI-08 (sin botón flotante), y 0 desbordamientos horizontales / 0 objetivos menores de 24 px en 320, 390, 768 y 1280 en la pestaña Día.
# Correr: BASE=http://localhost:8886 python3 scripts/prueba_v53_ui.py
import os, re, sys, json
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8886'); fallas = []; total = [0]
def ok(n, c, extra=''):
    total[0] += 1
    print(('  ✓ ' if c else '  ✗ ') + n + ('' if c else f'   {extra}'))
    if not c: fallas.append(n)
H = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*'}
def abrir(b, w=390, h=844, yo='osv', idioma='en', extra=''):
    c = b.new_context(viewport={'width': w, 'height': h}, service_workers='block'); c.clock.set_fixed_time('2032-04-20T12:00:00')
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}';localStorage['it27-bienvenida-osv']='1';localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page()
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    for i in range(3):
        try: pg.goto(f"{BASE}/web/?demo" + ('' if yo == 'osv' else f'&yo={yo}') + extra); pg.wait_for_selector('#app:not([hidden])', timeout=25000); break
        except Exception:
            if i == 2: raise
    pg.wait_for_timeout(700); return c, pg
MIDE = r"""()=>{const vw=document.documentElement.clientWidth,o={ov:document.documentElement.scrollWidth>vw+1,small:[]};
 for(const e of document.querySelectorAll('button,a[href],input:not([type=hidden]),select,textarea,summary')){const r=e.getBoundingClientRect(),s=getComputedStyle(e);
  if(!r.width||!r.height||s.visibility=='hidden'||e.matches('.salto,[type=checkbox],[type=radio]')||e.closest('.maplibregl-map'))continue;
  if(r.width<24||r.height<24)o.small.push((e.id||e.className||e.tagName)+' '+Math.round(r.width)+'x'+Math.round(r.height));}
 return o}"""
with sync_playwright() as p:
    b = p.chromium.launch()
    for yo in ('osv', 'lau'):
        c, pg = abrir(b, yo=yo, extra='&asistente')
        ok(f'[{yo}] ASI-08: no hay #fab, #fab-btn ni #fab-as', pg.evaluate("!document.querySelector('#fab,#fab-btn,#fab-as,#fab-foto,#foto')"))
        ok(f'[{yo}] el asistente tiene un solo acceso (#h-as)', pg.is_visible('#h-as'))
        # UX-02
        ok(f'[{yo}] UX-02: la tira de días es UNA parada de tabulador', pg.evaluate("[...document.querySelectorAll('#dias button')].filter(b=>b.tabIndex>=0).length") == 1)
        pg.focus('#dias .on'); pg.keyboard.press('ArrowRight'); pg.keyboard.press('ArrowRight')
        d1 = pg.evaluate("document.activeElement.dataset.d"); act = pg.evaluate("document.querySelector('#dias .on').dataset.d")
        ok(f'[{yo}] UX-02: las flechas mueven el foco sin cambiar de día', d1 and d1 != act, f'{d1} {act}')
        pg.keyboard.press('Enter'); pg.wait_for_timeout(400)
        ok(f'[{yo}] UX-02: tras Enter el foco va al contenido del día (no a BODY)', pg.evaluate("document.activeElement.id") == 'contenido' and pg.evaluate("document.querySelector('#dias .on').dataset.d") == d1)
        # UX-01
        pg.set_viewport_size({'width': 390, 'height': 440}); pg.click('#nuevo-item'); pg.wait_for_timeout(400)
        r = pg.evaluate("()=>{const d=document.querySelector('dialog[open]');const s=[...d.querySelectorAll('button')].find(x=>/^(Save|Guardar)$/.test(x.textContent.trim())).getBoundingClientRect();return {b:s.bottom,t:s.top,vh:innerHeight,mas:document.querySelector('details.fp-mas').open}}")
        ok(f'[{yo}] UX-01: Guardar a la vista a 390x440 sin desplazar', r['t'] >= 0 and r['b'] <= r['vh'], r)
        pg.evaluate("document.querySelector('dialog[open]').scrollTop=99999"); pg.wait_for_timeout(150)
        r = pg.evaluate("()=>{const d=document.querySelector('dialog[open]');const s=[...d.querySelectorAll('button')].find(x=>/^(Save|Guardar)$/.test(x.textContent.trim())).getBoundingClientRect();return [s.top>=0&&s.bottom<=innerHeight]}")
        ok(f'[{yo}] UX-01: Guardar sigue a la vista con el formulario desplazado', r[0])
        ok(f'[{yo}] UX-01: lo opcional está plegado y no se quitó ningún campo', not pg.evaluate("document.querySelector('details.fp-mas').open") and pg.evaluate("['boleto_obligatorio','compra_antes','reservado_si','reservado','enlace','costo_eur','nota'].every(n=>document.querySelector('details.fp-mas [name='+n+']'))"))
        pg.fill('[name=txt]', 'Gelato'); pg.click('summary:has-text("More details")'); pg.fill('[name=enlace]', 'http://x'); pg.click('summary:has-text("More details")')
        pg.click('dialog button[value=si]'); pg.wait_for_timeout(300)
        ok(f'[{yo}] UX-01: un campo inválido dentro de «Más detalles» lo abre y no guarda', pg.evaluate("document.querySelector('details.fp-mas').open") and pg.evaluate("!!document.querySelector('dialog[open]')"))
        pg.evaluate("document.querySelector('dialog[open]').close('no')")
        # UX-04: ficha
        pg.set_viewport_size({'width': 390, 'height': 844}); pg.wait_for_timeout(200)
        pg.click('#dias button[data-d="3"]'); pg.wait_for_timeout(300); pg.click('button.hj-nombre >> nth=2'); pg.wait_for_timeout(500); t = pg.inner_text('#hoja')
        ok(f'[{yo}] UX-04: la ficha no muestra «No data», «No photo» ni botones deshabilitados', not re.search(r'No data|Sin dato|No photo|Sin foto|Hours not confirmed', t) and pg.evaluate("document.querySelectorAll('#hoja button[disabled]').length") == 0, t[:200])
        pg.click('#hoja .hj-cerrar'); pg.wait_for_timeout(200)
        # UX-03: Eat
        pg.click('#tabs button[data-t="comer"]'); pg.wait_for_timeout(500)
        txt = pg.inner_text('#t-comer'); alto = pg.evaluate("document.querySelector('#t-comer').scrollHeight")
        ok(f'[{yo}] UX-03: el aviso de «sin verificar» sale una vez, no por tarjeta', len(re.findall(r'Place not checked|Menu not checked|listed, not verified|Hours not confirmed', txt)) == 0 and txt.count('Unless a card says otherwise') == 1, txt[:300])
        ok(f'[{yo}] UX-03: la nota de preferencias va plegada', pg.evaluate("!!document.querySelector('details.orden-por-que') && !document.querySelector('details.orden-por-que').open"))
        c.close()
    # ASI-06
    c, pg = abrir(b, idioma='es', extra='&asistente=red'); PEND = []
    pg.route(re.compile(r'.*/functions/v1/agente/chat.*'), lambda r: r.fulfill(status=204, headers=H) if r.request.method == 'OPTIONS' else PEND.append(r))
    pg.click('#h-as'); pg.wait_for_selector('#as-t'); pg.wait_for_timeout(300)
    top = lambda: pg.evaluate("document.querySelector('#as-t').getBoundingClientRect().top")
    y0 = top(); pg.fill('#as-t', 'Qué hacemos hoy'); pg.click('#as-ir'); pg.wait_for_timeout(400); y1 = top()
    PEND.pop(0).fulfill(status=200, content_type='application/json', headers=H, body=json.dumps({'respuesta': 'Hoy: Panteón. ' * 4, 'cambios': []})); pg.wait_for_selector('#as-ir:not([disabled])'); pg.wait_for_timeout(300); y2 = top()
    ys = []
    for i in range(3):
        pg.fill('#as-t', f'pregunta {i}'); pg.click('#as-ir'); pg.wait_for_timeout(200); PEND.pop(0).fulfill(status=200, content_type='application/json', headers=H, body=json.dumps({'respuesta': f'Respuesta {i}. ' * 12, 'cambios': []})); pg.wait_for_selector('#as-ir:not([disabled])'); pg.wait_for_timeout(250); ys.append(top())
    ok('ASI-06: el campo del asistente no brinca (antes, cargando, con respuesta y con historial)', max([y0, y1, y2] + ys) - min([y0, y1, y2] + ys) < 8, [y0, y1, y2] + ys)
    c.close()
    # anchos
    for w, h in [(320, 700), (390, 844), (768, 1024), (1280, 800)]:
        c, pg = abrir(b, w, h, extra='&asistente'); m = pg.evaluate(MIDE)
        ok(f'{w}: Día sin desbordamiento horizontal ni objetivos < 24 px', not m['ov'] and not m['small'], m)
        pg.click('#tabs button[data-t="comer"]'); pg.wait_for_timeout(400); m = pg.evaluate(MIDE)
        ok(f'{w}: Eat sin desbordamiento horizontal ni objetivos < 24 px', not m['ov'] and not m['small'], m)
        c.close()
    b.close()
print(f'{len(fallas)} con falla'); print(f'{total[0] - len(fallas)} bien, {len(fallas)} fallas'); sys.exit(1 if fallas else 0)
