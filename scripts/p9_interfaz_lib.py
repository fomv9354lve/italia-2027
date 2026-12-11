# Biblioteca de la prueba P07.1 / T33 / T34 (Road to 9.0, paquete n_interfaz): mide contraste, nombres, teclado y estados en la demo.
# Solo lee la interfaz; no cambia nada. Un navegador a la vez, siempre con nice -n 15.
import re, os, json
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8817')
PIELES = ['memphis', 'olivetti', 'italia']
SUBS = ['stays', 'transport', 'reservas', 'juntos', 'moverse', 'docs', 'actividad']
TABS = ['dia', 'falta', 'comer', 'gastos', 'mas']

# Contraste de texto (AA 4,5:1; 3:1 si es grande) y de bordes de campos (3:1). Compone fondos con transparencia; lo que tiene imagen o degradado detrás se cuenta aparte como «sin medir».
CONTRASTE_JS = r"""(raiz) => {
  const num = c => { const m = c.match(/[\d.]+/g); return m ? m.map(Number) : null; };
  const lum = ([r, g, b]) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
  const sobre = (f, b) => { const a = f[3] ?? 1; return [f[0] * a + b[0] * (1 - a), f[1] * a + b[1] * (1 - a), f[2] * a + b[2] * (1 - a)]; };
  const fondo = e => {
    const capas = [];
    for (let n = e; n; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.backgroundImage !== 'none') return null;
      const m = num(cs.backgroundColor); if (m && (m[3] ?? 1) > 0) { capas.push(m); if ((m[3] ?? 1) >= 1) break; }
    }
    let base = [255, 255, 255]; if (!capas.length || (capas[capas.length - 1][3] ?? 1) < 1) { const bc = num(getComputedStyle(document.body).backgroundColor); if (bc && (bc[3] ?? 1) > 0) base = bc.slice(0, 3); }
    for (let i = capas.length - 1; i >= 0; i--) base = sobre(capas[i], base);
    return base;
  };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const nombre = e => (e.id ? '#' + e.id : e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : ''));
  const R = document.querySelector(raiz) || document.body;
  const out = { texto: [], bordes: [], sin_medir: 0, medidos: 0 }, vistos = new Set();
  const w = document.createTreeWalker(R, NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const p = w.currentNode.parentElement; if (!p || vistos.has(p) || !w.currentNode.textContent.trim()) continue; vistos.add(p);
    if (!p.getBoundingClientRect().width || p.closest('[hidden], [aria-hidden=true], #mapa, script, style, .maplibregl-map') || (p.checkVisibility && !p.checkVisibility())) continue;
    const cs = getComputedStyle(p); if (+cs.opacity === 0 || cs.visibility === 'hidden') continue;
    let op = 1; for (let n = p; n && n !== document.body; n = n.parentElement) op *= +getComputedStyle(n).opacity;
    const bg = fondo(p); if (!bg) { out.sin_medir++; continue; }
    const fg = num(cs.color); if (!fg) continue;
    const efectivo = sobre([fg[0], fg[1], fg[2], (fg[3] ?? 1) * op], bg);
    const r = ratio(efectivo, bg), fs = parseFloat(cs.fontSize), grande = fs >= 24 || (fs >= 18.66 && +cs.fontWeight >= 700);
    const dis = p.closest(':disabled, [aria-disabled=true]') ? ' (desactivado)' : '';
    out.medidos++;
    if (r < (grande ? 3 : 4.5) && !dis) out.texto.push({ sel: nombre(p), txt: w.currentNode.textContent.trim().slice(0, 28), ratio: +r.toFixed(2), min: grande ? 3 : 4.5 });
  }
  for (const e of R.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]), select, textarea')) {
    if (!e.getBoundingClientRect().width || e.closest('[hidden]') || (e.checkVisibility && !e.checkVisibility())) continue;
    const cs = getComputedStyle(e), bg = fondo(e.parentElement || e), fb = fondo(e);
    const bc = num(cs.borderTopColor); const tieneBorde = parseFloat(cs.borderTopWidth) >= 1 && cs.borderTopStyle !== 'none';
    if (!bg) { out.sin_medir++; continue; }
    out.medidos++;
    const contra = tieneBorde && bc ? ratio(sobre(bc, bg), bg) : (fb ? ratio(fb, bg) : 0);
    if (contra < 3) out.bordes.push({ sel: nombre(e), ratio: +contra.toFixed(2) });
  }
  return out;
}"""

def abrir(b, ancho=390, alto=844, idioma='es', yo=None, piel=None, noche=False, extra='', demo=True, init=''):
    c = b.new_context(viewport={'width': ancho, 'height': alto}, service_workers='block', has_touch=ancho < 768, is_mobile=ancho < 768)
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1';" + init)
    pg = c.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    pg.route(re.compile(r'https://(?!localhost).*'), lambda r: r.abort())
    q = ('?demo&asistente' if demo else '?') + (f'&yo={yo}' if yo else '') + (f'&piel={piel}' if piel else '') + ('&vista=noche' if noche else '') + extra
    pg.goto(f'{BASE}/web/{q}')
    pg.wait_for_selector('#app:not([hidden])' if demo else '#entrar:not([hidden])', timeout=60000); pg.wait_for_timeout(900)
    return c, pg, errs

def tab(pg, t): pg.evaluate(f"document.querySelector('#tabs [data-t=\"{t}\"]')?.click()"); pg.wait_for_timeout(450)
def sub(pg, s):
    tab(pg, 'mas'); pg.evaluate("document.querySelector('#t-mas [data-volver]')?.click()"); pg.wait_for_timeout(250)
    pg.evaluate(f"document.querySelector('#t-mas [data-sub=\"{s}\"]')?.click()"); pg.wait_for_timeout(500)
def cuenta(pg): pg.evaluate("document.querySelector('#yo')?.click()"); pg.wait_for_timeout(500)
def asistente(pg):
    pg.evaluate("document.querySelector('#fab-btn')?.click()"); pg.wait_for_timeout(250)
    pg.evaluate("document.querySelector('#fab-as')?.click()"); pg.wait_for_timeout(700)

def superficies():
    """Lista (nombre, función que la abre, selector de la raíz a medir)."""
    s = [(f'pestaña {t}', (lambda pg, t=t: tab(pg, t)), '#app') for t in TABS]
    s += [(f'Viaje/{x}', (lambda pg, x=x: sub(pg, x)), '#t-mas') for x in SUBS]
    s += [('asistente', asistente, 'body'), ('cuenta', cuenta, '#t-cuenta')]
    return s

# Árbol de accesibilidad real del navegador (CDP): roles, nombres y estados tal como los ve un lector de pantalla. No hay axe y no se instala nada.
ROLES_CONTROL = {'button', 'link', 'textbox', 'combobox', 'checkbox', 'radio', 'switch', 'slider', 'spinbutton', 'searchbox', 'tab', 'menuitem', 'option', 'listbox'}
def arbol(pg):
    cdp = pg.context.new_cdp_session(pg)
    cdp.send('Accessibility.enable')
    nodos = cdp.send('Accessibility.getFullAXTree')['nodes']
    cdp.detach()
    return nodos
def propiedad(n, k):
    for p in n.get('properties', []):
        if p['name'] == k: return p['value'].get('value')
    return None
def sin_nombre_ax(pg):
    """Controles (por rol) sin nombre accesible, con su selector aproximado vía backendDOMNodeId."""
    cdp = pg.context.new_cdp_session(pg)
    cdp.send('Accessibility.enable'); cdp.send('DOM.enable'); cdp.send('DOM.getDocument', {'depth': 0})
    nodos = cdp.send('Accessibility.getFullAXTree')['nodes']
    malos = []
    for n in nodos:
        if n.get('ignored'): continue
        rol = (n.get('role') or {}).get('value')
        if rol not in ROLES_CONTROL: continue
        nom = ((n.get('name') or {}).get('value') or '').strip()
        if nom: continue
        if propiedad(n, 'hidden') or propiedad(n, 'disabled') and False: continue
        try:
            o = cdp.send('DOM.resolveNode', {'backendNodeId': n['backendDOMNodeId']})['object']['objectId']
            d = cdp.send('Runtime.callFunctionOn', {'objectId': o, 'returnByValue': True, 'functionDeclaration': "function(){ const r=this.getBoundingClientRect(); if(!r.width||!r.height||this.closest('[hidden]')||(this.checkVisibility&&!this.checkVisibility())) return null; return this.tagName.toLowerCase()+(this.id?'#'+this.id:'')+(typeof this.className==='string'&&this.className?'.'+this.className.trim().split(/\\s+/).slice(0,2).join('.'):'')+(this.getAttribute('type')?'[type='+this.getAttribute('type')+']':'')+' '+JSON.stringify((this.innerText||this.value||'').slice(0,20)); }"})['result'].get('value')
        except Exception: d = None
        if d: malos.append(f'{rol}: {d}')
    cdp.detach()
    return malos

# ---- Servidor simulado (page.route) para entrada, error y vacío: el cliente de Supabase es el real; no se llama a ninguna base. ----
import time
REF = 'iocoxsgjfnqkmfogwadz'
CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*'}
def _sesion(email): return {'access_token': 'a.b.c', 'refresh_token': 'r', 'token_type': 'bearer', 'expires_in': 3600, 'expires_at': int(time.time()) + 36000, 'user': {'id': 'u1', 'email': email, 'aud': 'authenticated', 'app_metadata': {}, 'user_metadata': {}}}
TABLAS = {
    'miembros': [{'email': 'osv@x.com', 'rol': 'osv', 'nombre': 'Teo', 'user_id': 'u1', 'creado': '2026-12-01'}, {'email': 'lau@x.com', 'rol': 'lau', 'nombre': 'Mia', 'user_id': 'u2', 'creado': '2026-12-01'}],
    'viaje': [{'id': 1, 'inicio': '2029-09-03', 'fin': '2029-09-18', 'tramos': [['Roma', 3], ['Nápoles', 3], ['Siena', 1], ['San Gimignano', 1, 'Siena'], ['Venecia', 8]]}],
}
class Servidor:
    """modo: ok (datos), vacio (sin filas del viaje), error (HTTP 500), caida (sin red)."""
    def __init__(s, modo='ok'): s.modo = modo; s.pedidos = []
    def manejar(s, route):
        rq = route.request
        if rq.method == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
        s.pedidos.append((rq.method, rq.url))
        if s.modo == 'caida': return route.abort('connectionfailed')
        m = re.search(r'/rest/v1/([a-z_]+)', rq.url)
        if '/rpc/' in rq.url: return route.fulfill(status=200, headers=CORS, content_type='application/json', body='null' if 'vincular' in rq.url else '[]')
        if '/auth/v1/otp' in rq.url: return route.fulfill(status=200, headers=CORS, content_type='application/json', body='{}')
        if not m: return route.fulfill(status=404, headers=CORS, content_type='application/json', body='{}')
        t = m.group(1)
        if s.modo == 'error' and t not in ('miembros', 'viaje'): return route.fulfill(status=500, headers=CORS, content_type='application/json', body=json.dumps({'message': 'boom'}))
        filas = TABLAS.get(t, []) if rq.method == 'GET' else []
        if t == 'miembros': filas = [f for f in filas if f['email'] == 'osv@x.com']
        return route.fulfill(status=200 if rq.method == 'GET' else 201, headers=CORS, content_type='application/json', body=json.dumps(filas))
def abrir_real(b, srv, ancho=390, alto=844, idioma='es', sesion=True, init=''):
    c = b.new_context(viewport={'width': ancho, 'height': alto}, service_workers='block', timezone_id='America/Toronto')
    ini = f"localStorage['it27-bienvenida-osv']='1'; localStorage['it27-idioma']='{idioma}';" + (f"if (!localStorage['sb-{REF}-auth-token']) localStorage['sb-{REF}-auth-token'] = JSON.stringify({json.dumps(_sesion('osv@x.com'))});" if sesion else '') + init
    c.add_init_script(ini)
    c.route(re.compile(r'https://[a-z0-9]+\.supabase\.co/.*'), srv.manejar)
    c.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    c.route(re.compile(r'wss://.*'), lambda r: r.abort())
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    pg.goto(f'{BASE}/web/'); pg.wait_for_timeout(2500)
    return c, pg, errs
