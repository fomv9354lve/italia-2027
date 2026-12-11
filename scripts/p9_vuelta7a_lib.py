# Road to 9.0 · s_vuelta7a: medidores compartidos por prueba_p9_vuelta7a.py (zoom al 200 %, contraste calculado, texto visible).
# No toca ninguna base ni servidor real.

# Medidor de columnas estrechas: recorre los nodos de texto visibles y mide el ancho útil de la caja donde se acomoda cada uno
# (el primer ancestro que no es «inline»: su ancho menos relleno y borde). Devuelve los que miden menos de `min` px, salvo etiquetas de una
# sola palabra corta (hasta 9 letras), horas, números e iconos sueltos.
JS_ESTRECHOS = r"""
(min) => {
  const out = [];
  const vis = el => { let n = el; while (n && n.nodeType === 1) { const s = getComputedStyle(n); if (s.display === 'none' || s.visibility === 'hidden' || n.hidden) return false; n = n.parentElement; } const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let t;
  while ((t = w.nextNode())) {
    const txt = t.textContent.replace(/\s+/g, ' ').trim(); if (!txt) continue;
    const el0 = t.parentElement; if (!el0 || ['SCRIPT', 'STYLE', 'NOSCRIPT', 'OPTION', 'TEXTAREA'].includes(el0.tagName)) continue;
    if (el0.closest('.maplibregl-map, .maplibregl-ctrl, [hidden], .sr, .sr-only, .solo-lector') || !vis(el0)) continue;
    // las cajas que se ajustan a su contenido (en línea, inline-block) no son columnas: se mide el contenedor donde se acomodan
    let el = el0; while (el.parentElement && /^(inline|contents|inline-block|inline-flex|inline-grid)$/.test(getComputedStyle(el).display)) el = el.parentElement;
    const s = getComputedStyle(el), r = el.getBoundingClientRect();
    const util = r.width - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) - parseFloat(s.borderLeftWidth) - parseFloat(s.borderRightWidth);
    if (util >= min) continue;
    const corto = txt.length <= 9, hora = /^[\d:.,·+\-–%€$ ]+$/.test(txt) || /^\d{1,2}:\d{2}/.test(txt), icono = txt.length <= 2;
    // una etiqueta corta que cabe en un solo renglón no es una columna estrecha (el texto no se parte)
    const rg = document.createRange(); rg.selectNodeContents(t); const renglones = new Set([...rg.getClientRects()].map(q => Math.round(q.top))).size;
    if (corto || hora || icono || (renglones <= 1 && txt.length <= 14)) continue;
    out.push({ txt: txt.slice(0, 50), util: Math.round(util), sel: el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className ? '.' + String(el.className).trim().split(/\s+/).slice(0, 2).join('.') : ''), alto: Math.round(r.height), cadena: (() => { const c = []; let n = el; for (let i = 0; i < 4 && n && n !== document.body; i++, n = n.parentElement) c.push(n.tagName.toLowerCase() + (n.id ? '#' + n.id : '') + (n.className ? '.' + String(n.className).trim().split(/\s+/)[0] : '')); return c.join(' < '); })() });
  }
  return out;
}
"""

# Contraste calculado (WCAG) de todos los textos de los elementos que casan con `sel`: devuelve [{txt, r, color, bg}] (pasen o no).
JS_CONTRASTE = r"""
(sel) => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 1; const cx = cv.getContext('2d', { willReadFrequently: true });
  const rgba = c => { cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#fff'; cx.fillRect(0, 0, 1, 1); cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); const w = cx.getImageData(0, 0, 1, 1).data;
    cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillRect(0, 0, 1, 1); cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); const k = cx.getImageData(0, 0, 1, 1).data;
    const A = Math.max(0, Math.min(1, 1 - ((w[0] - k[0]) / 255))); return A <= 0.001 ? [0, 0, 0, 0] : [Math.min(255, k[0] / A), Math.min(255, k[1] / A), Math.min(255, k[2] / A), A]; };
  const over = (f, b) => { const a = f[3]; return [f[0] * a + b[0] * (1 - a), f[1] * a + b[1] * (1 - a), f[2] * a + b[2] * (1 - a), 1]; };
  const lum = c => { const t = c.slice(0, 3).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * t[0] + .7152 * t[1] + .0722 * t[2]; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const fondo = el => { const cad = []; let n = el; while (n && n.nodeType === 1) { cad.push(n); n = n.parentElement; } cad.reverse(); let O = 1; let col = rgba(getComputedStyle(document.documentElement).backgroundColor); if (col[3] < 1) col = over(col, [255, 255, 255, 1]);
    for (const m of cad) { const st = getComputedStyle(m); O *= parseFloat(st.opacity); const c = rgba(st.backgroundColor); if (c[3] > 0) col = over([c[0], c[1], c[2], c[3] * O], col); } return { col, O }; };
  const out = [];
  document.querySelectorAll(sel).forEach(raiz => {
    const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT); let t;
    while ((t = w.nextNode())) {
      const txt = t.textContent.trim(); if (!txt) continue; const el = t.parentElement;
      const r0 = el.getBoundingClientRect(); if (r0.width < 1 || r0.height < 1) continue;
      const s = getComputedStyle(el), f = rgba(s.color), { col: bg, O } = fondo(el); const fg = over([f[0], f[1], f[2], f[3] * O], bg);
      out.push({ txt: txt.slice(0, 40), r: Math.round(ratio(fg, bg) * 100) / 100, color: s.color, bg: 'rgb(' + bg.slice(0, 3).map(Math.round) + ')', dis: !!el.closest(':disabled') });
    }
  });
  return out;
}
"""

# ---------- recorrido de pantallas en la demo (para el medidor de zoom) ----------
import os, re
BASE = os.environ.get('BASE', 'http://localhost:8853')
_BLOQ = re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*')
def abrir_demo(b, idioma, ancho, rol, alto=700):
    c = b.new_context(timezone_id='America/Toronto', viewport={'width': ancho, 'height': alto}, service_workers='block')
    c.add_init_script(f"localStorage['it27-bienvenida-{rol}']='1'; localStorage['it27-idioma']='{idioma}'; localStorage['it27d-idioma']='{idioma}'")
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.route(_BLOQ, lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo&asistente' + ('&yo=lau' if rol == 'lau' else '')); pg.wait_for_selector('#app:not([hidden])', timeout=15000); pg.wait_for_timeout(1200)
    return c, pg, errs
def _tab(pg, t): pg.click(f'#tabs [data-t={t}]'); pg.wait_for_timeout(350)
def _sub(pg, s):
    _tab(pg, 'mas')
    if pg.locator('#t-mas [data-volver]').count(): pg.click('#t-mas [data-volver]'); pg.wait_for_timeout(250)
    pg.evaluate("__it27.pintar()"); pg.wait_for_timeout(300)
    pg.evaluate(f"document.querySelector('#t-mas [data-sub={s}]').click()"); pg.wait_for_timeout(450)
def _abrir_details(pg): pg.evaluate("document.querySelectorAll('details').forEach(d => d.open = true)"); pg.wait_for_timeout(300)
def _medir(pg, nombre, res):
    desb = pg.evaluate('document.documentElement.scrollWidth > document.documentElement.clientWidth + 1')
    res.append((nombre, desb, pg.evaluate(JS_ESTRECHOS, 60)))
def recorrer_demo(pg):
    # Día (3, 7 de traslado y 13), To do, Comer, Gastos, portada de Trip y sus siete secciones, Cuenta y el diálogo del asistente.
    res = []
    for d in (3, 7, 13):
        pg.evaluate(f"sessionStorage.setItem('it27-dia-d-osv','{d}');sessionStorage.setItem('it27-dia-d-lau','{d}')")
        _tab(pg, 'dia'); pg.evaluate(f"document.querySelector('#dias [data-d=\"{d}\"]')?.click()"); pg.wait_for_timeout(400)
        _abrir_details(pg); _medir(pg, f'dia{d}', res)
    for t in ('falta', 'comer', 'gastos'):
        _tab(pg, t); _abrir_details(pg); _medir(pg, t, res)
    _tab(pg, 'mas')
    if pg.locator('#t-mas [data-volver]').count(): pg.click('#t-mas [data-volver]'); pg.wait_for_timeout(250)
    _abrir_details(pg); _medir(pg, 'trip-portada', res)
    for s in ('stays', 'transport', 'reservas', 'juntos', 'moverse', 'docs', 'actividad'):
        _sub(pg, s); _abrir_details(pg); _medir(pg, 'trip:' + s, res)
    pg.click('#yo'); pg.wait_for_selector('#t-cuenta #d-mis-datos'); pg.wait_for_timeout(300)
    _abrir_details(pg); _medir(pg, 'cuenta', res)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
    _tab(pg, 'dia')
    if pg.locator('#h-as:visible').count():
        pg.click('#h-as'); pg.wait_for_timeout(600)
        if pg.locator('#dlg[open]').count(): _medir(pg, 'asistente', res)
    return res
