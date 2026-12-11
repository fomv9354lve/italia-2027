# Barrido de «encimes» (ola 4): recorre pantallas, diálogos, hojas y avisos de la app en demo y busca
# lo que se pisa, se pega o se sale: botones pegados a una línea o a su tarjeta (< 4 px) o con poca
# separación (< 8 px), controles encimados, texto que toca texto o control, cosas que se salen del ancho o de su
# tarjeta, texto cortado y contenido tapado por la barra de pestañas fija o por un botón flotante al llegar al
# final del desplazamiento.
# Uso:  BASE=http://localhost:8785 python3 scripts/auditoria/barrido_encimes.py [--salida r.json] [--capturar DIR]
#         [--anchos 360,412] [--solo TEXTO] [--rapido]
# Importable: barrer(base, ...) devuelve (resultado, excluidos, no_abiertos, n_estados).
import json, os, re, sys, time
from playwright.sync_api import sync_playwright

# ---------------------------------------------------------------------------------------------------------
# Exclusiones deliberadas. Cada una dice qué tipos de hallazgo calla, dónde (selector CSS) y por qué.
#   modo 'cualquiera': basta que uno de los dos elementos del hallazgo esté dentro del selector.
#   modo 'mismo_grupo': los dos elementos deben estar dentro del MISMO elemento que casa con el selector
#                       (píldoras pegadas dentro de un grupo de opciones, botonera segmentada).
# Cada exclusión se cuenta; el resumen dice cuántas veces calló y por qué.
# ---------------------------------------------------------------------------------------------------------
EXCLUSIONES = [
    dict(id='grupo-opciones', tipos=['pegado a línea', 'poca separación', 'controles encimados', 'texto pisa texto'],
         sel='.opciones, .ola1-op, .seg, .segmentado, .repartir, .chips, .fil-ops, .gt-modo, fieldset', modo='mismo_grupo',
         motivo='Píldoras u opciones pegadas dentro de un mismo grupo (botonera segmentada o fieldset): el borde compartido es el diseño.'),
    dict(id='caja-mapa', tipos=['pegado a línea', 'poca separación', 'controles encimados', 'texto pisa texto', 'sale de su tarjeta', 'sale del ancho'],
         sel='#mapa, .maplibregl-map, .maplibregl-ctrl', modo='cualquiera',
         motivo='El mapa es una capa de dibujo: sus controles y marcas flotan sobre el lienzo a propósito.'),
    dict(id='portada-decorativa', tipos=['texto pisa texto'], sel='#portada', modo='cualquiera',
         motivo='La portada es decorativa (aria-hidden): su texto va sobre la imagen a propósito.'),
]

JS = r"""
(cfg) => {
  const EXC = cfg.exc, excluidos = {};
  const W = document.documentElement.clientWidth;
  const dlg = document.querySelector('#dlg'), hoja = document.querySelector('#hoja'), toast = document.querySelector('#toast');
  let raices;
  if (dlg && dlg.open) raices = [dlg];
  else if (hoja && !hoja.hidden && hoja.innerHTML.trim()) raices = [hoja.querySelector('.hj-panel') || hoja];
  else if (toast && !toast.hidden) raices = [toast];
  else { const en = document.querySelector('#entrar'); raices = en && !en.hidden ? [en] : [document.querySelector('#app') || document.body]; }
  const dentroRaiz = e => raices.some(r => r.contains(e));
  const recortado = e => { const r = e.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2; for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) { const s = getComputedStyle(a); if (s.overflow === 'visible' && s.overflowX === 'visible' && s.overflowY === 'visible') continue; if (raices.includes(a)) break; const q = a.getBoundingClientRect(); if (cx < q.left - 1 || cx > q.right + 1 || cy < q.top - 1 || cy > q.bottom + 1) return true; } return false; };
  const vis = e => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 4 && r.height > 4 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.05 && (e.offsetParent !== null || s.position === 'fixed') && (!e.checkVisibility || e.checkVisibility({ contentVisibilityAuto: true, visibilityProperty: true, opacityProperty: true })) && !recortado(e); };
  const pinta = c => c && !/rgba\(\d+, \d+, \d+, 0\)|transparent/.test(c);
  // lo fijo o pegajoso (barra de pestañas, tira de días) se mide aparte, al final del desplazamiento: al desplazarse el contenido pasa por debajo a propósito
  const flota = e => { for (let a = e; a && a !== document.body; a = a.parentElement) { if (raices.includes(a)) return false; const p = getComputedStyle(a).position; if (p === 'fixed' || p === 'sticky') return true; } return false; };
  const todos = []; for (const r of raices) { if (vis(r) || r === dlg) todos.push(r); todos.push(...[...r.querySelectorAll('*')].filter(e => vis(e) && !flota(e))); }
  const esCtrlTag = e => /^(BUTTON|INPUT|SELECT|TEXTAREA|SUMMARY)$/.test(e.tagName) || (e.tagName === 'A' && e.hasAttribute('href'));
  const conBorde = e => { const s = getComputedStyle(e); return parseFloat(s.borderTopWidth) > 0 && parseFloat(s.borderBottomWidth) > 0 && pinta(s.borderTopColor); };
  const ctrl = todos.filter(e => { if (!(/^(BUTTON|INPUT|SELECT|TEXTAREA)$/.test(e.tagName) || (e.tagName === 'A' && parseFloat(getComputedStyle(e).borderTopWidth) > 0))) return false; return conBorde(e) && e.type !== 'checkbox' && e.type !== 'radio' && e.type !== 'hidden'; });
  const ctrlTodos = todos.filter(e => esCtrlTag(e) && e.type !== 'hidden');
  const nom = e => (e.id ? '#' + e.id : e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : ''));
  const ruta = e => { const p = []; let x = e; for (let i = 0; i < 3 && x && x !== document.body; i++, x = x.parentElement) p.unshift(nom(x)); return p.join(' > '); };
  const cssPath = e => { const p = []; for (let x = e; x && x.nodeType === 1 && x !== document.documentElement; x = x.parentElement) { if (x.id) { p.unshift('#' + CSS.escape(x.id)); break; } const par = x.parentElement; p.unshift(x.tagName.toLowerCase() + ':nth-child(' + (par ? [...par.children].indexOf(x) + 1 : 1) + ')'); } return p.join(' > '); };
  const txt = e => (e.innerText || e.value || e.placeholder || '').trim().replace(/\s+/g, ' ').slice(0, 30);
  const sal = []; const vistos = new Set();
  const excluida = (tipo, a, b) => { for (const x of EXC) { if (!x.tipos.includes(tipo)) continue; const ca = a && a.closest(x.sel), cb = b && b.closest(x.sel); const casa = x.modo === 'mismo_grupo' ? (ca && b ? ca === cb : false) : !!(ca || cb); if (casa) { excluidos[x.id] = (excluidos[x.id] || 0) + 1; return true; } } return false; };
  const alta = (tipo, a, b, px, extra) => { if (excluida(tipo, a, b)) return; sal.push({ tipo, control: ruta(a), texto: txt(a), linea: b ? ruta(b) + (extra || '') : (extra || ''), px: +(+px).toFixed(1), donde: '', y: Math.round(a.getBoundingClientRect().top + scrollY), selA: cssPath(a), selB: b ? cssPath(b) : '' }); };
  // 1 y 4d: control con borde cerca de una línea ajena (< 4 px: pegado; < 8 px: poca separación)
  const lineas = [];
  for (const e of todos) { const s = getComputedStyle(e), r = e.getBoundingClientRect(); if (e.tagName === 'HR') { lineas.push({ e, y: r.top, x0: r.left, x1: r.right, lado: 'hr' }); continue; }
    if (parseFloat(s.borderBottomWidth) > 0 && pinta(s.borderBottomColor)) lineas.push({ e, y: r.bottom - parseFloat(s.borderBottomWidth) / 2, x0: r.left, x1: r.right, lado: 'abajo' });
    if (parseFloat(s.borderTopWidth) > 0 && pinta(s.borderTopColor)) lineas.push({ e, y: r.top + parseFloat(s.borderTopWidth) / 2, x0: r.left, x1: r.right, lado: 'arriba' }); }
  const MIN = 4, MIN2 = 8;
  for (const b of ctrl) { const r = b.getBoundingClientRect(); if (r.bottom < 0) continue;
    for (const l of lineas) { if (l.e === b || b.contains(l.e)) continue; if (Math.min(r.right, l.x1) - Math.max(r.left, l.x0) < 8) continue;
      const dentro = l.e.contains(b); const dArr = r.top - l.y, dAba = l.y - r.bottom;
      if (dentro) { const lr = l.e.getBoundingClientRect(); if (lr.width < r.width + 12 && lr.height < r.height + 12) continue; }
      // una línea de un control hermano que solo comparte borde no es una línea divisoria
      if (esCtrlTag(l.e) && !dentro && (Math.abs(dArr) < 2 || Math.abs(dAba) < 2)) continue;
      const d = dArr > -3 && dArr < MIN2 ? dArr : dAba > -3 && dAba < MIN2 ? dAba : null; if (d === null) continue;
      alta(d < MIN ? 'pegado a línea' : 'poca separación', b, l.e, d, ' (' + l.lado + ', ' + (dArr > -3 && dArr < MIN2 ? 'arriba' : 'abajo') + ')'); } }
  // 2 controles encimados
  for (let i = 0; i < ctrl.length; i++) for (let j = i + 1; j < ctrl.length; j++) { const a = ctrl[i], b = ctrl[j]; if (a.contains(b) || b.contains(a)) continue; const p = a.getBoundingClientRect(), q = b.getBoundingClientRect(); const w = Math.min(p.right, q.right) - Math.max(p.left, q.left), h = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top); if (w > 1 && h > 1) alta('controles encimados', a, b, Math.min(w, h), ' «' + txt(b).slice(0, 20) + '»'); }
  // cajas de texto (una por línea de cada nodo de texto) y de controles
  // el texto recortado por un ancestro con overflow (puntos suspensivos, desplazamiento) solo cuenta en lo que se ve
  const recorta = (e, q) => { let l = q.left, r = q.right, t = q.top, b = q.bottom; for (let a = e; a && !raices.includes(a) && a !== document.body; a = a.parentElement) { const s = getComputedStyle(a); if (s.overflowX !== 'visible' || s.overflowY !== 'visible') { const z = a.getBoundingClientRect(); if (s.overflowX !== 'visible') { l = Math.max(l, z.left); r = Math.min(r, z.right); } if (s.overflowY !== 'visible') { t = Math.max(t, z.top); b = Math.min(b, z.bottom); } } } return r > l && b > t ? { left: l, right: r, top: t, bottom: b, width: r - l, height: b - t } : null; };
  const cajas = [], rg = document.createRange();
  for (const e of todos) { if (/^(OPTION|SCRIPT|STYLE|TEXTAREA|SELECT|SVG|PATH)$/i.test(e.tagName)) continue; for (const n of e.childNodes) { if (n.nodeType !== 3 || !n.nodeValue.trim()) continue; rg.selectNodeContents(n); for (const q0 of rg.getClientRects()) { const q = recorta(e, q0); if (!q || q.width < 2 || q.height < 4) continue; const m = q.height * 0.12; cajas.push({ e, k: 't', l: q.left, r: q.right, t: q.top + m, b: q.bottom - m }); } } }
  for (const e of ctrlTodos) { const q = e.getBoundingClientRect(); cajas.push({ e, k: 'c', l: q.left, r: q.right, t: q.top, b: q.bottom }); }
  // 4a texto que toca o pisa otro texto o un control
  for (let i = 0; i < cajas.length; i++) for (let j = i + 1; j < cajas.length; j++) { const a = cajas[i], b = cajas[j]; if (a.e === b.e || (a.k === 'c' && b.k === 'c')) continue;
    const w = Math.min(a.r, b.r) - Math.max(a.l, b.l), h = Math.min(a.b, b.b) - Math.max(a.t, b.t); if (w <= 1 || h <= 1) continue;
    if (a.k === 't' && b.k === 't' && (a.e.contains(b.e) || b.e.contains(a.e))) continue;
    if (a.k === 'c' && b.k === 't') { if (a.e.contains(b.e)) continue; } else if (b.k === 'c' && a.k === 't') { if (b.e.contains(a.e)) continue; }
    const key = 'tt' + (a.e === b.e) + cssPath(a.e) + '|' + cssPath(b.e); if (vistos.has(key)) continue; vistos.add(key);
    alta('texto pisa texto', a.k === 'c' ? b.e : a.e, a.k === 'c' ? a.e : b.e, Math.min(w, h), ' «' + txt(a.k === 'c' ? a.e : b.e).slice(0, 20) + '»'); }
  // 4b fuera del ancho de la pantalla o de su tarjeta
  const scrollerX = e => { for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) { const s = getComputedStyle(a); if (/auto|scroll|hidden|clip/.test(s.overflowX)) { if (raices.includes(a)) return false; return true; } } return false; };
  const tarjeta = e => { for (let a = e.parentElement; a && !raices.includes(a) && a !== document.body; a = a.parentElement) { const s = getComputedStyle(a); const bw = parseFloat(s.borderLeftWidth) > 0 && pinta(s.borderLeftColor) || parseFloat(s.borderRightWidth) > 0 && pinta(s.borderRightColor); const sombra = s.boxShadow && s.boxShadow !== 'none'; const fondo = pinta(s.backgroundColor) && a.getBoundingClientRect().width < W - 4 && parseFloat(s.borderTopLeftRadius) > 0; if (bw || sombra || fondo) return a; } return null; };
  const fuera = new Set();
  for (const c of cajas) { const e = c.e; if (fuera.has(e)) continue; const cs = getComputedStyle(e);
    if (!scrollerX(e) && (c.r > W + 1 || c.l < -1)) { fuera.add(e); alta('sale del ancho', e, null, Math.max(c.r - W, -c.l), ' (pantalla ' + W + ')'); continue; }
    const t = tarjeta(e); if (t && !scrollerX(e)) { const q = t.getBoundingClientRect(); const ts = getComputedStyle(t); if (/auto|scroll|hidden|clip/.test(ts.overflowX)) continue; if (c.r > q.right + 1 || c.l < q.left - 1) { fuera.add(e); alta('sale de su tarjeta', e, t, Math.max(c.r - q.right, q.left - c.l), ''); } } }
  if (document.documentElement.scrollWidth > W + 1 && !dlg?.open) sal.push({ tipo: 'sale del ancho', control: 'html', texto: '', linea: 'la página entera se desplaza de lado', px: document.documentElement.scrollWidth - W, donde: '', y: 0, selA: 'body', selB: '' });
  // texto cortado
  for (const e of todos) { if (!/^(BUTTON|A|H1|H2|H3|LABEL|SUMMARY|P|SPAN|B|STRONG|SMALL|LI|DT|DD)$/.test(e.tagName)) continue; const s = getComputedStyle(e); if (e.scrollWidth > e.clientWidth + 2 && s.overflow !== 'visible' && s.textOverflow !== 'ellipsis' && e.clientWidth > 0 && !/auto|scroll/.test(s.overflowX)) alta('texto cortado', e, null, e.scrollWidth - e.clientWidth, ''); }
  return { sal, excluidos };
}
"""

# Al final del desplazamiento: lo último de la pantalla debe verse entero por encima de lo fijo.
JS_FIN = r"""
(cfg) => {
  const EXC = cfg.exc, excluidos = {}; const sal = [];
  const dlg = document.querySelector('#dlg'), hoja = document.querySelector('#hoja');
  const nom = e => (e.id ? '#' + e.id : e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : ''));
  const cssPath = e => { const p = []; for (let x = e; x && x.nodeType === 1 && x !== document.documentElement; x = x.parentElement) { if (x.id) { p.unshift('#' + CSS.escape(x.id)); break; } const par = x.parentElement; p.unshift(x.tagName.toLowerCase() + ':nth-child(' + (par ? [...par.children].indexOf(x) + 1 : 1) + ')'); } return p.join(' > '); };
  const visible = e => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 2 && r.height > 2 && s.visibility !== 'hidden' && s.display !== 'none' && +s.opacity > 0.05 && (!e.checkVisibility || e.checkVisibility({ contentVisibilityAuto: true, visibilityProperty: true, opacityProperty: true })); };
  const excl = (tipo, a) => { for (const x of EXC) if (x.tipos.includes(tipo) && a.closest(x.sel)) { excluidos[x.id] = (excluidos[x.id] || 0) + 1; return true; } return false; };
  const alta = (tipo, a, tapa, px) => { if (excl(tipo, a)) return; sal.push({ tipo, control: nom(a), texto: (a.innerText || a.value || '').trim().replace(/\s+/g, ' ').slice(0, 30), linea: tapa, px: +(+px).toFixed(1), donde: '', y: Math.round(a.getBoundingClientRect().top + scrollY), selA: cssPath(a), selB: '' }); };
  const interesa = e => /^(BUTTON|INPUT|SELECT|TEXTAREA|SUMMARY|A|H1|H2|H3|P|LABEL|LI|DT|DD|SMALL)$/.test(e.tagName) || [...e.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim());
  if (dlg && dlg.open || hoja && !hoja.hidden && hoja.innerHTML.trim()) {
    // diálogo u hoja: el contenedor con desplazamiento llega al fondo y lo último debe quedar entero a la vista
    const raiz = dlg && dlg.open ? dlg : (hoja.querySelector('.hj-panel') || hoja);
    const cands = [raiz, ...raiz.querySelectorAll('*')].filter(e => { const s = getComputedStyle(e); return /auto|scroll/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 1; });
    for (const c of cands) c.scrollTop = c.scrollHeight;
    const rr = raiz.getBoundingClientRect();
    if (rr.top < -1 || rr.bottom > innerHeight + 1) sal.push({ tipo: 'tapado al final', control: nom(raiz), texto: '', linea: 'el diálogo es más alto que la pantalla y no se desplaza', px: Math.max(-rr.top, rr.bottom - innerHeight), donde: '', y: 0, selA: cssPath(raiz), selB: '' });
    const hijos = [...raiz.querySelectorAll('*')].filter(e => interesa(e) && visible(e) && !(e.closest('details') && !e.closest('details').open && e.tagName !== 'SUMMARY'));
    let ult = null, ub = -1e9; for (const e of hijos) { const b = e.getBoundingClientRect().bottom; if (b > ub) { ub = b; ult = e; } }
    const tope = Math.min(innerHeight, rr.bottom);
    if (ult && ub > tope + 1) alta('tapado al final', ult, 'queda fuera de la pantalla en el fondo del diálogo', ub - tope);
    return { sal, excluidos };
  }
  // pantalla: al llegar al final nada queda bajo la barra de pestañas ni bajo un botón flotante
  const fijos = []; const agrega = (e, nombre) => { if (e && !e.hidden && visible(e)) fijos.push({ e, nombre, r: e.getBoundingClientRect() }); };
  const tabs = document.querySelector('#tabs'); if (tabs && getComputedStyle(tabs).position === 'fixed') agrega(tabs, 'la barra de pestañas');
  agrega(document.querySelector('#fab-btn'), 'el botón flotante ✦'); agrega(document.querySelector('#hoy'), 'el botón «Hoy»');
  const fabFoto = document.querySelector('#fab-foto'); if (fabFoto && getComputedStyle(fabFoto.parentElement).display !== 'none' && !document.querySelector('#fab-menu').hidden) agrega(fabFoto, 'el botón de foto');
  const dentroFijo = e => fijos.some(f => f.e.contains(e) || e.contains(f.e));
  const raiz = document.querySelector('#contenido') || document.body;
  for (const e of [raiz, ...raiz.querySelectorAll('*')]) { if (e === raiz || !interesa(e) || !visible(e) || dentroFijo(e)) continue; if (e.closest('details:not([open])') && e.tagName !== 'SUMMARY' && !e.closest('summary')) continue; if (e.closest('#portada, #mapa')) continue;
    // un contenedor con desplazamiento propio no deja caer su contenido bajo la barra
    const r = e.getBoundingClientRect(); const own = [...e.childNodes].some(n => n.nodeType === 3 && n.nodeValue.trim()) || /^(BUTTON|INPUT|SELECT|TEXTAREA|SUMMARY|A)$/.test(e.tagName); if (!own) continue;
    for (const f of fijos) { const w = Math.min(r.right, f.r.right) - Math.max(r.left, f.r.left), h = Math.min(r.bottom, f.r.bottom) - Math.max(r.top, f.r.top); if (w > 2 && h > 2) { alta('tapado al final', e, 'tapado por ' + f.nombre, h); break; } } }
  return { sal, excluidos };
}
"""

JS_ABRIR_DETALLES = """() => { const raiz = (document.querySelector('#dlg[open]') || (document.querySelector('#hoja:not([hidden])')) || document.querySelector('#contenido') || document.body);
  raiz.querySelectorAll('details:not([open])').forEach(d => { if (d.offsetParent !== null || d.closest('dialog[open]')) d.open = true; }); }"""

def clic(pg, sel, n=0):
    ok = pg.evaluate("""([s, n]) => { const e = document.querySelectorAll(s)[n]; if (!e) return false; for (let x = e.parentElement; x; x = x.parentElement) if (x.tagName === 'DETAILS') x.open = true; e.click(); return true; }""", [sel, n])
    pg.wait_for_timeout(300)
    return ok

def reset(pg):
    pg.evaluate("""() => { const d = document.querySelector('#dlg'); if (d && d.open) d.close('no'); document.querySelector('#hoja .hj-cerrar')?.click(); const t = document.querySelector('#toast'); if (t) { t.hidden = true; } const m = document.querySelector('#fab-menu'); if (m && !m.hidden) document.querySelector('#fab-btn')?.click(); scrollTo(0, 0); }""")
    pg.wait_for_timeout(120)

def tab(pg, t): return clic(pg, f'#tabs [data-t="{t}"]')
def sub(pg, s): tab(pg, 'mas'); return clic(pg, f'#t-mas [data-sub="{s}"]')
def dia(pg, n, t='dia'): tab(pg, t); return clic(pg, f'#dias [data-d="{n}"]')

# Cada escenario: (nombre, función que lleva la app a ese estado y devuelve True si lo logró)
def escenarios():
    E = []
    def add(n, f): E.append((n, f))
    add('cuenta', lambda pg: clic(pg, '#yo'))
    for t in ('dia', 'falta', 'comer', 'gastos', 'mas'): add(t, lambda pg, t=t: tab(pg, t))
    for s in ('stays', 'transport', 'reservas', 'juntos', 'moverse', 'docs', 'actividad'): add('viaje:' + s, lambda pg, s=s: sub(pg, s))
    # pestaña Día: llegada, normal, cambio de ciudad (a Florencia, a Siena, a Venecia), día suelto sin plan y último
    for d, que in ((3, 'llegada'), (4, 'normal'), (7, 'cambio a Florencia'), (11, 'cambio a Siena'), (12, 'San Gimignano'), (13, 'cambio a Venecia'), (14, 'Venecia sin plan'), (18, 'último')):
        add(f'dia {d} ({que})', lambda pg, d=d: dia(pg, d))
        add(f'comer día {d}', lambda pg, d=d: dia(pg, d, 'comer'))
    add('dia 3: fab abierto', lambda pg: tab(pg, 'dia') and clic(pg, '#fab-btn'))
    add('dia 3: hueco «+ agregar plan»', lambda pg: dia(pg, 3) and clic(pg, '[data-hueco]'))
    add('dia 3: ficha de actividad', lambda pg: dia(pg, 3) and clic(pg, '[data-ficha]', 3))
    add('dia 3: ficha de actividad (primera)', lambda pg: dia(pg, 3) and clic(pg, '[data-ficha]', 0))
    add('dia 3: buscar sin resultados', lambda pg: dia(pg, 3) and (pg.evaluate("""() => { const q = document.querySelector('#q-hj'); if (!q) return false; q.value = 'zzzqqqxxyy'; q.dispatchEvent(new Event('input', { bubbles: true })); return true; }""")) and (pg.wait_for_timeout(1200) or True))
    add('dia 3: buscar lugar con resultados', lambda pg: dia(pg, 3) and (pg.evaluate("""() => { const q = document.querySelector('#q-hj'); if (!q) return false; q.value = 'Pantheon'; q.dispatchEvent(new Event('input', { bubbles: true })); return true; }""")) and (pg.wait_for_timeout(1400) or True))
    add('dia 3: agregar recomendado', lambda pg: dia(pg, 3) and clic(pg, '[data-reco]'))
    add('dia 3: «agregar un lugar» (asistente)', lambda pg: dia(pg, 3) and clic(pg, '#quiero-lugar'))
    add('asistente (cabecera)', lambda pg: tab(pg, 'falta') and clic(pg, '#h-as'))
    add('asistente (flotante)', lambda pg: dia(pg, 3) and clic(pg, '#fab-btn') and clic(pg, '#fab-as'))
    # diálogos
    add('dlg: agregar actividad', lambda pg: dia(pg, 3) and clic(pg, '#nuevo-item'))
    add('dlg: agregar actividad (día 7)', lambda pg: dia(pg, 7) and clic(pg, '#nuevo-item'))
    add('dlg: editar actividad', lambda pg: dia(pg, 3) and clic(pg, '[data-plan]', 0))
    add('dlg: editar actividad (4.ª)', lambda pg: dia(pg, 3) and clic(pg, '[data-plan]', 3))
    add('dlg: agregar tarea', lambda pg: tab(pg, 'falta') and clic(pg, '#n-tarea-p'))
    add('dlg: editar tarea', lambda pg: tab(pg, 'falta') and clic(pg, '[data-tarea]'))
    add('dlg: tarea de la mascota', lambda pg: tab(pg, 'falta') and clic(pg, '[data-a="mascota"]'))
    add('dlg: agregar pago', lambda pg: tab(pg, 'gastos') and clic(pg, '#n-pago'))
    add('dlg: editar pago', lambda pg: tab(pg, 'gastos') and clic(pg, '[data-edp]'))
    add('dlg: agregar traslado', lambda pg: sub(pg, 'transport') and clic(pg, '#n-tras'))
    add('dlg: editar traslado', lambda pg: sub(pg, 'transport') and clic(pg, '[data-tras]'))
    add('dlg: traslado desde Falta', lambda pg: tab(pg, 'falta') and clic(pg, '[data-a="tras"][data-d="11"]'))
    add('dlg: agregar hotel a mano', lambda pg: tab(pg, 'falta') and clic(pg, '[data-a="hotel-ya"]'))
    add('dlg: editar hospedaje', lambda pg: sub(pg, 'stays') and clic(pg, '[data-hot]'))
    add('dlg: buscar hotel', lambda pg: sub(pg, 'stays') and clic(pg, '#n-hotel'))
    add('dlg: buscar hotel (Falta)', lambda pg: tab(pg, 'falta') and clic(pg, '[data-a="hotel"]'))
    add('dlg: editar reserva o entrada', lambda pg: sub(pg, 'reservas') and clic(pg, '[data-plan-ed]'))
    add('dlg: votar la cena (enviar voto)', lambda pg: dia(pg, 3, 'comer') and clic(pg, '[data-v="si"]') and clic(pg, '[data-acc="enviar"]'))
    add('comer: votos marcados', lambda pg: dia(pg, 3, 'comer') and clic(pg, '[data-v="si"]') and clic(pg, '[data-v="veto"]', 1))
    add('dlg: sugerir un lugar', lambda pg: dia(pg, 3, 'comer') and clic(pg, '[data-acc="proponer"]'))
    add('dlg: revisar acuerdos', lambda pg: dia(pg, 3, 'comer') and clic(pg, '[data-acc="acuerdos"]'))
    add('comer: restaurante abierto', lambda pg: dia(pg, 3, 'comer') and clic(pg, '#t-comer details summary', 0))
    add('comer: otros lugares abiertos', lambda pg: dia(pg, 7, 'comer') and clic(pg, '#t-comer details.mas-filas summary'))
    add('juntos: retirar mi sí', lambda pg: sub(pg, 'juntos') and clic(pg, '[data-ac]'))
    add('falta: bandeja confirmar pago', lambda pg: tab(pg, 'mas') and clic(pg, '[data-bandeja][data-accion="confirmar"]'))
    add('gastos: dividir', lambda pg: tab(pg, 'gastos') and clic(pg, '[data-r="mitad"]'))
    return E

def medir_estado(pg, nombre, ctx, cfg, res, excl, capt):
    pg.wait_for_timeout(120)
    h = []
    def pasa():
        r = pg.evaluate(JS, cfg); h.extend(r['sal']); _suma(excl, r['excluidos'])
    pasa()
    pg.evaluate(JS_ABRIR_DETALLES); pg.wait_for_timeout(150); pasa()
    # fin del desplazamiento
    pg.evaluate("""() => { scrollTo(0, 1e7); }"""); pg.wait_for_timeout(150)
    r = pg.evaluate(JS_FIN, cfg); h.extend(r['sal']); _suma(excl, r['excluidos'])
    vistos = set(); fin = []
    for x in h:
        k = (x['tipo'], x['control'], x['linea'])
        if k in vistos: continue
        vistos.add(k); fin.append(x)
    res[ctx + '·' + nombre] = fin
    if capt and fin: capturar(pg, capt, ctx + '·' + nombre, fin)

def _suma(a, b):
    for k, v in b.items(): a[k] = a.get(k, 0) + v

_capturados = set()
def capturar(pg, carpeta, nombre, fin):
    os.makedirs(carpeta, exist_ok=True)
    for x in fin:
        k = (x['tipo'], x['control'].split(' > ')[-1], x['linea'].split(' (')[0].split(' > ')[-1])
        if k in _capturados: continue
        _capturados.add(k)
        ok = pg.evaluate("""([a, b]) => { document.querySelectorAll('[data-enc]').forEach(e => e.removeAttribute('data-enc')); const A = document.querySelector(a); if (!A) return false; A.setAttribute('data-enc', 'a'); if (b) { try { document.querySelector(b)?.setAttribute('data-enc', 'b'); } catch (e) {} } A.scrollIntoView({ block: 'center' }); if (!document.getElementById('enc-estilo')) { const s = document.createElement('style'); s.id = 'enc-estilo'; s.textContent = '[data-enc=a]{outline:2px solid #e00!important;outline-offset:1px}[data-enc=b]{outline:2px dashed #07f!important;outline-offset:1px}'; document.head.appendChild(s); } return true; }""", [x['selA'], x['selB']])
        if not ok: continue
        pg.wait_for_timeout(200)
        arch = os.path.join(carpeta, re.sub(r'[^\w.-]+', '_', nombre + '_' + x['tipo'] + '_' + x['control'].split(' > ')[-1])[:150] + '.png')
        pg.screenshot(path=arch)
        pg.evaluate("() => document.querySelectorAll('[data-enc]').forEach(e => e.removeAttribute('data-enc'))")

def abre(nav, base, ancho, alto, yo, idi, extra=''):
    ctx = nav.new_context(viewport={'width': ancho, 'height': alto}, service_workers='block', locale='es-MX' if idi == 'es' else 'en-US', device_scale_factor=1)
    ctx.add_init_script(f"localStorage['it27-idioma']='{idi}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = ctx.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)[:200]))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter|[a-z]\.tile).*'), lambda r: r.abort())
    pg.goto(f'{base}/web/?demo&asistente' + ('&yo=lau' if yo == 'lau' else '') + extra, wait_until='networkidle')
    pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(700)
    return ctx, pg

def barrer(base, anchos=(360, 412), solo=None, capturar_en=None, rapido=False, log=print):
    res = {}; excl = {}; no_abiertos = []; errores = []; n = 0
    cfg = {'exc': EXCLUSIONES}
    with sync_playwright() as p:
        nav = p.chromium.launch()
        for ancho in anchos:
            alto = 800 if ancho == 360 else 915
            for yo in ('osv', 'lau'):
                for idi in ('en', 'es'):
                    pre = f'{ancho}·{yo}·{idi}'
                    ctx, pg = abre(nav, base, ancho, alto, yo, idi)
                    esc = escenarios()
                    # los que borran o guardan van al final; el orden de arriba solo abre
                    for nombre, f in esc:
                        if solo and solo not in nombre: continue
                        reset(pg)
                        try: ok = f(pg)
                        except Exception as e: ok = False; errores.append(f'{pre}·{nombre}: {str(e)[:120]}')
                        if ok is False or ok is None or (ok is not True and not ok):
                            no_abiertos.append(f'{pre}·{nombre}'); continue
                        medir_estado(pg, nombre, pre, cfg, res, excl, capturar_en); n += 1
                    # estados que necesitan otra carga de la página
                    for nombre, extra, paso in (('bienvenida de primer uso', '&bienvenida', None), ('búsqueda caída (aviso)', '&busqueda=falla', lambda pg: dia(pg, 3) and clic(pg, '#nuevo-item'))):
                        if solo and solo not in nombre: continue
                        c2, p2 = abre(nav, base, ancho, alto, yo, idi, extra)
                        try:
                            ok = True if paso is None else paso(p2)
                            if ok: medir_estado(p2, nombre, pre, cfg, res, excl, capturar_en); n += 1
                            else: no_abiertos.append(f'{pre}·{nombre}')
                        except Exception as e: no_abiertos.append(f'{pre}·{nombre}'); errores.append(str(e)[:120])
                        errores.extend(p2.errs); c2.close()
                    # aviso con «Deshacer», confirmaciones y estados que cambian datos (al final: ya no importa el estado)
                    if not solo or 'deshacer' in solo or 'borrar' in solo:
                        for nombre, paso in (
                            ('aviso con deshacer (tarea hecha)', lambda pg: tab(pg, 'falta') and clic(pg, '[data-a="hecho"]') and (pg.wait_for_timeout(600) or True)),
                            ('dlg: confirmar borrar actividad', lambda pg: dia(pg, 3) and clic(pg, '[data-plan]', 0) and clic(pg, '#dlg .peligro')),
                            ('dlg: ticket (revisa el recibo)', lambda pg: tab(pg, 'gastos') and pg.evaluate("""() => { const i = document.querySelector('#foto'); if (!i) return false; const dt = new DataTransfer(); dt.items.add(new File([Uint8Array.from(atob('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA='), c => c.charCodeAt(0))], 'r.jpg', { type: 'image/jpeg' })); i.files = dt.files; i.dispatchEvent(new Event('change', { bubbles: true })); return true; }""") and (pg.wait_for_timeout(1500) or True) and pg.evaluate("() => document.querySelector('#dlg')?.open")),
                        ):
                            reset(pg)
                            try: ok = paso(pg)
                            except Exception as e: ok = False; errores.append(f'{pre}·{nombre}: {str(e)[:120]}')
                            if not ok: no_abiertos.append(f'{pre}·{nombre}'); continue
                            medir_estado(pg, nombre, pre, cfg, res, excl, capturar_en); n += 1
                    errores.extend(pg.errs); ctx.close()
                    log(f'  {pre}: {n} estados hasta ahora, {sum(len(v) for v in res.values())} hallazgos')
        nav.close()
    return res, excl, no_abiertos, n, errores

def resumen(res, excl, no_abiertos, n, errores, dur):
    tot = sum(len(v) for v in res.values())
    print(f'estados recorridos {n}, hallazgos {tot}, no abiertos {len(no_abiertos)}, errores de página {len(errores)}, {dur:.0f} s')
    agr = {}
    for k, v in res.items():
        for x in v:
            c = (x['tipo'], x['control'].split(' > ')[-1], x['linea'].split(' (')[0].split(' > ')[-1] if x['linea'] else '', x['linea'][-14:])
            agr.setdefault(c, {'n': 0, 'ej': k, 'texto': x['texto'], 'px': x['px'], 'ruta': x['control'], 'linea': x['linea']}); agr[c]['n'] += 1
    for c, d in sorted(agr.items(), key=lambda z: (z[0][0], -z[1]['n'])): print(f"{d['n']:3d}× {c[0]} | {d['ruta']} «{d['texto']}» | {d['linea']} | {d['px']} px | ej. {d['ej']}")
    if excl:
        print('excluidos (falsos positivos deliberados):')
        for x in EXCLUSIONES: print(f"  {excl.get(x['id'], 0):4d}× {x['id']}: {x['motivo']}")
    if no_abiertos: print('no se pudo abrir:', sorted({re.sub(r'^\d+·\w+·\w+·', '', z) for z in no_abiertos}))
    if errores: print('errores de página:', sorted(set(errores))[:5])
    return tot

if __name__ == '__main__':
    a = sys.argv[1:]
    def opt(n, d=None): return a[a.index(n) + 1] if n in a else d
    base = os.environ.get('BASE', 'http://localhost:8785')
    anchos = tuple(int(z) for z in opt('--anchos', '360,412').split(','))
    t0 = time.time()
    r, e, na, n, er = barrer(base, anchos, opt('--solo'), opt('--capturar'))
    tot = resumen(r, e, na, n, er, time.time() - t0)
    if opt('--salida'): json.dump({'res': r, 'excl': e, 'no_abiertos': na}, open(opt('--salida'), 'w'), ensure_ascii=False, indent=1)
    sys.exit(1 if tot else 0)
