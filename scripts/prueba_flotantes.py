# Los botones flotantes solo viven en Día y nunca tapan un botón o enlace visible (P2). Modo demo, 390x844, 5 pestañas x 2 roles.
# Correr: python3 scripts/prueba_flotantes.py   (servidor en la raíz del proyecto; BASE=http://localhost:8728)
import os, re, sys
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8728'); fallas = []; hechas = 0
def ok(n, c, extra=''):
    global hechas; hechas += 1
    print(('  ✓ ' if c else '  ✗ ') + n + ('' if c else f'   {extra}'))
    if not c: fallas.append(n)
JS = """() => {
  const vis = e => { const q = e.getBoundingClientRect(); if (!q.width || !q.height) return false; const s = getComputedStyle(e); if (s.visibility === 'hidden' || s.display === 'none') return false;
    for (let x = e; x && x !== document.body; x = x.parentElement) { const t = getComputedStyle(x); if (t.display === 'none' || +t.opacity < 0.05 || t.visibility === 'hidden') return false; } return true; };
  const flot = [...document.querySelectorAll('body *')].filter(e => getComputedStyle(e).position === 'fixed' && !e.closest('#tabs, #hoja, dialog, #dlg, #toast, .modal') && !e.matches('#tabs, #hoja, dialog, #dlg, #toast, .modal') && vis(e) && getComputedStyle(e).pointerEvents !== 'none');
  const act = [...document.querySelectorAll('main button, main a[href], main input:not([type=hidden]), main select, main textarea, main summary, main label.boton')].filter(e => vis(e) && !flot.some(f => f.contains(e)));
  const hit = [];
  for (const f of flot) { const r = f.getBoundingClientRect(); const nav = document.querySelector('#tabs')?.getBoundingClientRect().top ?? 9999;
    for (const e of act) { const q = e.getBoundingClientRect(); if (q.top >= nav) continue; if (q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top) hit.push((f.id || f.className) + ' tapa ' + (e.id || e.tagName + ':' + (e.textContent || '').trim().slice(0, 30))); } }
  return { flot: flot.map(f => f.id || f.className), hit };
}"""
with sync_playwright() as p:
    b = p.chromium.launch()
    for yo in ('osv', 'lau'):
        c = b.new_context(timezone_id='America/Toronto', viewport={'width': 390, 'height': 844}, service_workers='block')
        c.add_init_script("localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'; localStorage['it27-idioma']='en'")
        pg = c.new_page(); pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
        pg.goto(f'{BASE}/web/?demo&asistente' + ('&yo=lau' if yo == 'lau' else '')); pg.wait_for_timeout(1500)
        for t in ('dia', 'falta', 'comer', 'gastos', 'mas'):
            pg.click(f'#tabs [data-t={t}]'); pg.wait_for_timeout(500)
            malos = set(); flotan = set(); alto = pg.evaluate('document.documentElement.scrollHeight'); y = 0
            while True:
                pg.evaluate(f'window.scrollTo(0,{y})'); pg.wait_for_timeout(450)
                r = pg.evaluate(JS); flotan.update(r['flot']); malos.update(r['hit'])
                if y + 844 >= alto: break
                y += 300
            if t != 'dia': ok(f'[{yo}] {t}: ningún botón flotante (solo en Día)', not flotan, sorted(flotan))
            ok(f'[{yo}] {t}: ningún flotante tapa un botón o enlace visible', not malos, sorted(malos)[:5])
        c.close()
    b.close()
print(f'{hechas - len(fallas)} de {hechas} pruebas pasaron'); sys.exit(1 if fallas else 0)
