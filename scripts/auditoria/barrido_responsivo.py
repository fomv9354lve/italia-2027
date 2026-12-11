# Auditoría · barrido responsivo (sección 13 del protocolo de GPT del 9-dic-2026).
# Recorre anchos × pieles × fase del viaje × pestañas en modo demo (sin backend ni datos reales) y MIDE, no opina:
#   desborde horizontal del documento, elementos que se salen de la pantalla, etiquetas de pestañas partidas, título recortado,
#   controles tapados por la barra inferior o el botón flotante al final del scroll, objetivos táctiles chicos y texto diminuto.
# Solo Chromium: WebKit y Firefox no están instalados en esta Mac (queda BLOCKED en el reporte, no PASS).
# Correr: python3 scripts/auditoria/barrido_responsivo.py [carpeta_salida]   (BASE=http://localhost:8728 por omisión)
import os, re, sys, json, time
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8728')
SALIDA = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', '..', 'docs', 'auditoria_2026-12-09', 'evidencia', 'responsivo')
os.makedirs(SALIDA, exist_ok=True)
ANCHOS = [(320, 568), (360, 640), (375, 667), (390, 844), (412, 915), (430, 932), (768, 1024), (1024, 768), (1280, 800), (1440, 900), (1920, 1080)]
PIELES = ['memphis', 'olivetti', 'italia']
# El viaje del demo es del 3 al 18 de mayo de 2032. «antes» = 145 días antes; «durante» = segundo día, a media mañana en Italia.
FASES = {'antes': '2031-12-10T18:00:00Z', 'durante': '2032-05-04T08:30:00Z'}
TABS = ['dia', 'falta', 'comer', 'gastos', 'mas']
# R9 (B04.11): además de las cinco pestañas se recorren la cuenta (se abre con #yo) y la pantalla de entrada (sin sesión, con Supabase simulado).
TABS_R9 = TABS + ['cuenta']
CORS = {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*'}
def sin_sesion(route):
    if route.request.method == 'OPTIONS': return route.fulfill(status=204, headers=CORS)
    return route.fulfill(status=200, headers=CORS, content_type='application/json', body='[]')

MEDIR = r"""
(ANCHO) => {
  const vw = ANCHO || innerWidth, vh = innerHeight, doc = document.documentElement;
  // checkVisibility descarta lo que vive dentro de un <details> cerrado (content-visibility: hidden): tiene caja, pero no se ve ni se toca.
  const visible = e => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0 && (!e.checkVisibility || e.checkVisibility()); };
  const enCarril = e => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll' || o === 'hidden' || o === 'clip') return true; } return false; };
  const nombre = e => (e.id ? '#' + e.id : e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '')) + ' «' + (e.getAttribute('aria-label') || e.innerText || e.value || '').trim().replace(/\s+/g, ' ').slice(0, 40) + '»';
  const sec = document.querySelector('main > section:not([hidden])') || document.body;
  const todo = [...document.querySelectorAll('header *, nav *, main > section:not([hidden]) *, #fab *, #hoy')].filter(visible);
  // 1. desborde horizontal del documento
  const desborde = Math.max(doc.scrollWidth, document.body.scrollWidth, innerWidth) - vw;
  // 2. elementos que se salen (fuera de carriles que se desplazan a propósito)
  const fuera = todo.filter(e => { const r = e.getBoundingClientRect(); return (r.right > vw + 1 || r.left < -1) && !enCarril(e) && getComputedStyle(e).position !== 'fixed'; }).slice(0, 8).map(nombre);
  // 3. etiquetas de pestañas partidas en dos renglones
  const partidas = [...document.querySelectorAll('#tabs button')].filter(b => { const rg = document.createRange(); rg.selectNodeContents(b); const ys = new Set([...rg.getClientRects()].filter(r => r.width > 1).map(r => Math.round(r.top / 4))); const txt = [...b.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim()); if (!txt.length) return false; const r2 = document.createRange(); r2.selectNodeContents(txt[txt.length - 1]); return new Set([...r2.getClientRects()].map(r => Math.round(r.top))).size > 1; }).map(b => b.dataset.t);
  // 4. textos recortados con elipsis o cortados (título y marca)
  const recortados = [...document.querySelectorAll('header h1, header .app, #cab-dia h2, #cab-dia h1, #tabs button')].filter(e => visible(e) && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX !== 'visible').map(nombre);
  // 5. accionables
  const acc = [...sec.querySelectorAll('a[href], button, input, select, textarea, summary, [role=button]')].filter(visible);
  const chicos24 = acc.filter(e => { const r = e.getBoundingClientRect(); return (r.width < 24 || r.height < 24) && !['checkbox', 'radio'].includes(e.type); }).map(nombre);
  const chicos44 = acc.filter(e => { const r = e.getBoundingClientRect(); return r.height < 44 && r.height >= 24; }).length;
  // 6. texto diminuto (< 12 px)
  const mini = new Set(); const w = document.createTreeWalker(sec, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) { if (!n.textContent.trim()) continue; const p = n.parentElement; if (!p || !visible(p)) continue; const fs = parseFloat(getComputedStyle(p).fontSize); if (fs < 12) mini.add(fs + 'px ' + nombre(p)); }
  const palabras = (sec.innerText || '').trim().split(/\s+/).filter(Boolean).length;
  const primera = [...sec.querySelectorAll('.paso')].filter(e => visible(e) && e.getBoundingClientRect().top < vh && e.getBoundingClientRect().top >= 0).length;
  const pasos = [...sec.querySelectorAll('.paso')].filter(visible).length;
  return { palabras, primera, pasos, vw, vh, alto: doc.scrollHeight, desborde, fuera, partidas, recortados, accionables: acc.length, chicos24: chicos24.slice(0, 8), n_chicos24: chicos24.length, chicos44, mini: [...mini].slice(0, 6), n_mini: mini.size };
}
"""
# Al final del scroll: ¿queda algún accionable debajo de la barra inferior o del botón flotante (inalcanzable)?
TAPADOS = r"""
() => {
  scrollTo(0, document.documentElement.scrollHeight);
  const visible = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (!e.checkVisibility || e.checkVisibility()); };
  const nombre = e => (e.id ? '#' + e.id : e.tagName.toLowerCase()) + ' «' + (e.getAttribute('aria-label') || e.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 40) + '»';
  const sec = document.querySelector('main > section:not([hidden])'); if (!sec) return [];
  const tapas = [document.querySelector('#tabs'), document.querySelector('#fab-btn'), document.querySelector('#hoy')].filter(e => e && visible(e) && !e.hidden).map(e => [e.id, e.getBoundingClientRect()]).filter(([, t]) => t.top > innerHeight / 2);
  const out = [];
  for (const e of sec.querySelectorAll('a[href], button, input, select, summary')) {
    if (!visible(e)) continue; const r = e.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) continue;
    for (const [id, t] of tapas) { const ix = Math.max(0, Math.min(r.right, t.right) - Math.max(r.left, t.left)), iy = Math.max(0, Math.min(r.bottom, t.bottom) - Math.max(r.top, t.top)); if (ix * iy > 0.35 * r.width * r.height) out.push(nombre(e) + ' bajo #' + id); }
  }
  scrollTo(0, 0); return out.slice(0, 6);
}
"""
filas = []; t0 = time.time()
with sync_playwright() as p:
    MOTOR = os.environ.get('MOTOR', 'chromium')  # chromium | webkit | firefox
    b = getattr(p, MOTOR).launch()
    for piel in PIELES:
        for fase, hora in FASES.items():
            for (w, h) in ANCHOS:
                c = b.new_context(timezone_id='America/Monterrey', viewport={'width': w, 'height': h}, service_workers='block', has_touch=w < 1024, **({} if MOTOR == 'firefox' else {'is_mobile': w < 768}))  # Firefox no admite is_mobile
                c.add_init_script("localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'; localStorage['it27-idioma']='en'")
                pg = c.new_page(); errs = []
                pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
                pg.clock.set_fixed_time(hora)
                pg.route('https://api.frankfurter.dev/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{"rates":{"CAD":1.5,"MXN":20.5,"USD":1.08}}'))
                pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo).*'), lambda r: r.abort())
                try:
                    pg.goto(f'{BASE}/web/?demo&asistente&piel={piel}', wait_until='load'); pg.wait_for_selector('#app:not([hidden])', timeout=15000); pg.wait_for_timeout(700)
                except Exception as x:
                    filas.append({'piel': piel, 'fase': fase, 'ancho': w, 'tab': '*', 'estado': 'BLOCKED', 'motivo': 'la app no arrancó: ' + str(x)[:120]}); c.close(); continue
                for t in TABS_R9:
                    try:
                        pg.evaluate("document.querySelector('#yo').click()" if t == 'cuenta' else f"document.querySelector('#tabs [data-t={t}]').click()"); pg.wait_for_timeout(350)
                        m = pg.evaluate(MEDIR, w); m['tapados'] = pg.evaluate(TAPADOS)
                        sec_id = pg.evaluate("document.querySelector('main > section:not([hidden])')?.id")
                        if sec_id != 't-' + t: raise RuntimeError(f'se midió {sec_id}, no t-{t}')
                    except Exception as x:
                        filas.append({'piel': piel, 'fase': fase, 'ancho': w, 'tab': t, 'estado': 'BLOCKED', 'motivo': str(x)[:160]}); continue
                    fallas = []
                    if m['desborde'] > 1: fallas.append(f"desborde horizontal de {m['desborde']} px")
                    if m['fuera']: fallas.append('fuera de pantalla: ' + '; '.join(m['fuera'][:3]))
                    if m['partidas']: fallas.append('pestañas partidas: ' + ', '.join(m['partidas']))
                    if m['recortados']: fallas.append('recortado: ' + '; '.join(m['recortados'][:3]))
                    if m['tapados']: fallas.append('tapado al final: ' + '; '.join(m['tapados'][:3]))
                    if m['n_chicos24']: fallas.append(f"{m['n_chicos24']} controles < 24 px: " + '; '.join(m['chicos24'][:3]))
                    fila = {'piel': piel, 'fase': fase, 'ancho': w, 'alto_vp': h, 'tab': t, 'estado': 'FAIL' if fallas else 'PASS', 'fallas': fallas, 'avisos': {'controles_menores_44': m['chicos44'], 'texto_menor_12': m['n_mini'], 'ej_texto': m['mini'][:3]}, 'accionables': m['accionables'], 'palabras': m['palabras'], 'pasos': m['pasos'], 'pasos_primera_pantalla': m['primera'], 'alto_pagina': m['alto'], 'errores_js': errs[:2]}
                    if fallas:
                        f = f'{piel}_{fase}_{w}_{t}.png'; pg.screenshot(path=os.path.join(SALIDA, f)); fila['captura'] = f
                    filas.append(fila)
                c.close()
            # entrada: sin sesión y sin ?demo; solo una fase (el reloj no la cambia)
            if fase != 'antes': continue
            for (w, h) in ANCHOS:
                c = b.new_context(viewport={'width': w, 'height': h}, service_workers='block', has_touch=w < 1024, **({} if MOTOR == 'firefox' else {'is_mobile': w < 768}))
                c.add_init_script("localStorage['it27-idioma']='en'")
                c.route(re.compile(r'https://[a-z0-9]+\.supabase\.co/.*'), sin_sesion)
                pg = c.new_page()
                try:
                    pg.goto(f'{BASE}/web/?piel={piel}', wait_until='load'); pg.wait_for_selector('#entrar:not([hidden])', timeout=15000); pg.wait_for_timeout(500)
                    m = pg.evaluate(MEDIR, w)
                except Exception as x:
                    filas.append({'piel': piel, 'fase': 'entrada', 'ancho': w, 'tab': 'entrada', 'estado': 'BLOCKED', 'motivo': str(x)[:160]}); c.close(); continue
                fallas = []
                if m['desborde'] > 1: fallas.append(f"desborde horizontal de {m['desborde']} px")
                if m['n_chicos24']: fallas.append(f"{m['n_chicos24']} controles < 24 px: " + '; '.join(m['chicos24'][:3]))
                filas.append({'piel': piel, 'fase': 'entrada', 'ancho': w, 'alto_vp': h, 'tab': 'entrada', 'estado': 'FAIL' if fallas else 'PASS', 'fallas': fallas, 'avisos': {'controles_menores_44': m['chicos44'], 'texto_menor_12': m['n_mini']}, 'accionables': m['accionables'], 'palabras': m['palabras'], 'pasos': 0, 'pasos_primera_pantalla': 0, 'alto_pagina': m['alto']})
                c.close()
    b.close()
json.dump({'base': BASE, 'motor': os.environ.get('MOTOR', 'chromium'), 'anchos': [a for a, _ in ANCHOS], 'pieles': PIELES, 'fases': FASES, 'filas': filas}, open(os.path.join(SALIDA, 'resultado.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
n = len(filas); f = [x for x in filas if x['estado'] == 'FAIL']; bl = [x for x in filas if x['estado'] == 'BLOCKED']
print(f'{n} estados medidos en {time.time() - t0:.0f} s: {n - len(f) - len(bl)} PASS, {len(f)} FAIL, {len(bl)} BLOCKED')
from collections import Counter
print('FAIL por ancho:', dict(sorted(Counter(x['ancho'] for x in f).items())))
print('FAIL por pestaña:', dict(Counter(x['tab'] for x in f)))
print('FAIL por piel:', dict(Counter(x['piel'] for x in f)))
tipos = Counter(re.split(r'[:0-9]', y)[0].strip() for x in f for y in x['fallas'])
print('tipos de falla:', dict(tipos))
base = [x for x in filas if x.get('ancho') == 390 and x.get('piel') == 'memphis' and x['estado'] != 'BLOCKED']
for x in base: print(f"  390 px · {x['fase']:8s} · {x['tab']:6s}: {x['palabras']:5d} palabras, {x['accionables']:3d} controles, alto {x['alto_pagina']:6d} px" + (f", {x['pasos_primera_pantalla']} de {x['pasos']} actividades en la primera pantalla" if x['tab'] == 'dia' else ''))
