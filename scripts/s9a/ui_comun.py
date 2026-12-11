import os, re, json
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8863')
AQUI = os.path.dirname(os.path.abspath(__file__))
RESP = {'respuesta': 'OK', 'cambios': []}
ok_n = fallas = 0
SAL = []
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; SAL.append('  ok ' + n)
    else: fallas += 1; SAL.append('  FALLA ' + n + ' | ' + str(extra)[:500])
    print(SAL[-1], flush=True)
def servidor(route):
    route.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(RESP))
def nuevo(b, w, idioma='es', piel='memphis', vista='dia', alto=760, yo='osv', extra=''):
    c = b.new_context(viewport={'width': w, 'height': alto}, service_workers='block')
    c.add_init_script(f"if(!sessionStorage.getItem('r19')){{ localStorage.clear(); sessionStorage.setItem('r19','1'); }} localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)[:200]))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.route(re.compile(r'.*/functions/v1/agente/chat.*'), servidor)
    pg.goto(f'{BASE}/web/?demo&asistente=red&piel={piel}&vista={vista}' + ('&yo=lau' if yo == 'lau' else '') + extra); pg.wait_for_selector('#app:not([hidden])', timeout=60000); pg.wait_for_timeout(900)
    return c, pg
def abrir(pg):
    pg.click('#h-as'); pg.wait_for_selector('#as-t', timeout=10000)
def preguntar(pg, t):
    pg.fill('#as-t', t); pg.click('#as-ir'); pg.wait_for_selector('#as-ir:not([disabled])', timeout=20000); pg.wait_for_timeout(120)
def filas(pg): return pg.evaluate("() => JSON.stringify([window.__it27.E.plan.filter(p=>!p.borrado).length, (window.__it27.E.tareas||[]).filter(p=>!p.borrado).length])")
def estado(pg):
    return pg.evaluate("""()=>{const e=document.querySelector('#as-r .as-estado');if(!e)return null;const t=e.querySelector('.as-estado-txt');const r=document.querySelector('#as-r .as-resp');const er=e.getBoundingClientRect(), rr=r?r.getBoundingClientRect():null, dl=document.querySelector('#dlg').getBoundingClientRect();
      return {txt:t.innerText,k:e.dataset.estado,rol:e.getAttribute('role'),nombre:e.getAttribute('aria-label'),top:Math.round(er.top),bot:Math.round(er.bottom),gap:rr?Math.round(er.top-rr.bottom):null,vh:innerHeight,dTop:Math.round(dl.top),dBot:Math.round(dl.bottom),vivo:!!e.closest('[aria-live=polite]'), vivoAttr:e.closest('[aria-live]')?.getAttribute('aria-live'), sobra:Math.round(Math.max(0,er.right-dl.right))}}""")
