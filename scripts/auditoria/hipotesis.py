# Auditoría · observaciones para las 20 hipótesis de Gemini y GPT (sección 21 del encargo funcional del 9-dic-2026).
# No dictamina: mide lo que hay en pantalla (demo, viaje ficticio del 3 al 18 de mayo de 2032) y lo deja en un JSON con capturas.
# El dictamen (confirmada, refutada, parcial, no comprobable) se escribe aparte, citando estas observaciones.
# Correr SOLO (ningún otro Playwright a la vez): python3 scripts/auditoria/hipotesis.py [carpeta_salida]
import os, re, sys, json
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8728')
SALIDA = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', '..', 'docs', 'auditoria_2026-12-09', 'evidencia', 'hipotesis')
os.makedirs(SALIDA, exist_ok=True)
ESCENAS = [('antes', '2031-12-10T18:00:00Z'), ('durante', '2032-05-03T13:30:00Z')]
ANCHOS = [320, 360, 390]
TABS = ['dia', 'falta', 'comer', 'gastos', 'mas']
OBS = r"""
(tab) => {
  const vis = e => { if (!e) return false; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0 && (!e.checkVisibility || e.checkVisibility()); };
  const txt = e => (e.getAttribute?.('aria-label') || e.innerText || '').trim().replace(/\s+/g, ' ');
  const sec = document.querySelector('#t-' + tab), cab = document.querySelector('header');
  const ctl = raiz => [...raiz.querySelectorAll('a[href], button, summary')].filter(vis);
  const o = { tab };
  // H01 · títulos: recorte real (desborde no visible) y palabras partidas a media palabra
  const heads = [...document.querySelectorAll('header h1, header .app, header #sub')].concat([...sec.querySelectorAll('h1, h2, h3')]).filter(vis);
  o.titulos_recortados = heads.filter(h => h.scrollWidth > h.clientWidth + 1 && getComputedStyle(h).overflowX !== 'visible').map(h => txt(h).slice(0, 50));
  o.palabras_partidas = [];
  for (const h of heads) { const w = document.createTreeWalker(h, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) { const re = /\S+/g; let m;
      while ((m = re.exec(n.data))) { const r = document.createRange(); r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
        const tops = new Set([...r.getClientRects()].filter(x => x.width > 0).map(x => Math.round(x.top)));
        if (tops.size > 1) o.palabras_partidas.push(`«${m[0]}» en ${h.tagName.toLowerCase()} «${txt(h).slice(0, 40)}» (${Math.round(parseFloat(getComputedStyle(h).fontSize))} px)`); } } }
  // H05 · botón flotante: qué texto o control tapa en la primera pantalla
  const fab = document.querySelector('#fab-btn');
  if (vis(fab)) { const f = fab.getBoundingClientRect(); o.fab = { x: Math.round(f.left), y: Math.round(f.top), w: Math.round(f.width), h: Math.round(f.height) };
    const hojas = [...sec.querySelectorAll('h1, h2, h3, h4, p, small, b, span, a, button, dt, dd, li')].filter(e => vis(e) && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()));
    o.fab_tapa = hojas.filter(e => { const r = e.getBoundingClientRect(); const ix = Math.max(0, Math.min(r.right, f.right) - Math.max(r.left, f.left)), iy = Math.max(0, Math.min(r.bottom, f.bottom) - Math.max(r.top, f.top)); return ix * iy > 0 && document.elementFromPoint(Math.min(r.right, f.right) - ix / 2, Math.min(r.bottom, f.bottom) - iy / 2)?.closest('#fab-btn, #fab'); }).map(e => e.tagName.toLowerCase() + ' «' + txt(e).slice(0, 40) + '»').slice(0, 6); }
  // H06 · controles Edit
  const edits = ctl(sec).filter(e => /^(edit|editar)$/i.test(txt(e)));
  o.edit = { cuantos: edits.length, alto_px: [...new Set(edits.map(e => Math.round(e.getBoundingClientRect().height)))], actividades: sec.querySelectorAll('.pasox, .paso').length };
  // H09 · alojamiento: cuántas veces se pide
  o.hotel = { menciones: [...sec.querySelectorAll('*')].filter(e => vis(e) && [...e.childNodes].some(n => n.nodeType === 3 && /hotel|stay|lodging/i.test(n.data))).map(e => txt(e).slice(0, 60)), botones: ctl(sec).map(txt).filter(t => /find hotel|already booked|ask the assistant|add by hand/i.test(t)) };
  // H10 · contador
  o.contador = [...((cab?.innerText || '') + '\n' + sec.innerText).matchAll(/[^\n]*\b\d+\s+days?\b[^\n]*/gi)].map(m => m[0].trim().slice(0, 60));
  // H11 · encuentro
  o.encuentro = { cajas: [...sec.querySelectorAll('.re-caja')].filter(vis).length, bloques: [...sec.querySelectorAll('*')].filter(e => vis(e) && [...e.childNodes].some(n => n.nodeType === 3 && /meet[- ]?up|meet at|you meet/i.test(n.data))).map(e => e.tagName.toLowerCase() + (e.className ? '.' + String(e.className).split(' ')[0] : '') + ' «' + txt(e).slice(0, 70) + '»') };
  // H12 · Flexible
  o.flexible = [...sec.querySelectorAll('.chip.flex')].filter(vis).map(c => { const it = c.closest('.pasox, .paso, article, li') || c.parentElement; return txt(it).slice(0, 90); });
  o.reservado = [...sec.querySelectorAll('.chip.res')].filter(vis).length;
  // H13 y H14 · puertas al asistente y a «agregar»
  o.asistente = ctl(document.body).map(e => txt(e)).filter(t => /assistant|^ask\b|ask the/i.test(t));
  o.agregar = ctl(sec).map(e => txt(e)).filter(t => /\badd\b/i.test(t));
  // H16 · español en la interfaz en inglés
  const es = /[ñ¿¡áíóú]|\b(los|las|para|con|sin|que|hoy|día|una|por|está|viaje|comida|cena|juntos)\b/i;
  const w2 = document.createTreeWalker(sec, NodeFilter.SHOW_TEXT); let n2; const mezcla = new Set();
  while ((n2 = w2.nextNode())) { const t = n2.data.trim(); if (t && es.test(t) && vis(n2.parentElement)) mezcla.add(t.replace(/\s+/g, ' ').slice(0, 70)); }
  o.espanol = [...mezcla].slice(0, 25);
  // H17 · trayectos: cómo se rotulan
  o.trayectos = [...new Set([...sec.querySelectorAll('.meta, .tr, .traslado, small, .t')].filter(vis).map(txt).filter(t => /\bmin\b|walk|taxi|train|metro|bus|approx|estimate|~\d|\bkm\b/i.test(t)).map(t => t.slice(0, 80)))].slice(0, 25);
  // H07 · tira de días
  const dias = [...document.querySelectorAll('#dias [data-d]')];
  if (tab === 'dia' && dias.length) { const c = document.querySelector('#dias'), cr = c.getBoundingClientRect();
    o.dias = { total: dias.length, enteros_a_la_vista: dias.filter(d => { const r = d.getBoundingClientRect(); return r.left >= cr.left - 1 && r.right <= Math.min(innerWidth, cr.right) + 1; }).length, toque_px: `${Math.round(dias[0].getBoundingClientRect().width)}×${Math.round(dias[0].getBoundingClientRect().height)}`, se_desplaza: c.scrollWidth > c.clientWidth + 1, boton_today: vis(document.querySelector('#hoy')) }; }
  // primera pantalla: cuántas palabras antes de la primera actividad
  const p1 = sec.querySelector('.pasox, .paso'); o.primera_actividad_y = p1 ? Math.round(p1.getBoundingClientRect().top + scrollY) : null; o.alto_pantalla = innerHeight;
  return o;
}
"""
PORTADA = r"""
() => {
  const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const hoja = [...document.querySelectorAll('#t-dia *')].filter(e => vis(e) && [...e.childNodes].some(n => n.nodeType === 3 && /\d+°/.test(n.data)));
  if (!hoja.length) return null;
  const clima = hoja[0].closest('div, figcaption, p') || hoja[0]; let caja = clima.parentElement;
  while (caja && caja.getBoundingClientRect().height < 120 && caja.id !== 't-dia') caja = caja.parentElement;
  const R = e => { const r = e.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top + scrollY), w: Math.round(r.width), h: Math.round(r.height) }; };
  const cruza = (a, b) => { const ix = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)), iy = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)); return ix * iy; };
  const grandes = [...caja.querySelectorAll('*')].filter(e => vis(e) && parseFloat(getComputedStyle(e).fontSize) >= 48 && [...e.childNodes].some(n => n.nodeType === 3 && /\d/.test(n.data)));
  const rc = R(clima), out = { caja: R(caja), clase_caja: caja.id || caja.className, clima: { ...rc, texto: clima.innerText.replace(/\n/g, ' · ') }, numeros: [] };
  for (const g of grandes) { const rg = R(g), b = g.getBoundingClientRect(), arriba = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
    out.numeros.push({ texto: g.innerText.trim(), ...rg, px_que_tapa_el_clima: cruza(rc, rg), pct_del_numero: Math.round(100 * cruza(rc, rg) / (rg.w * rg.h)), en_el_centro_hay: arriba ? (arriba === g || g.contains(arriba) ? 'el número' : arriba.tagName.toLowerCase() + '.' + String(arriba.className).split(' ')[0]) : null }); }
  return out;
}
"""
res = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for fase, hora in ESCENAS:
        for ancho in ANCHOS:
            c = b.new_context(timezone_id='America/Monterrey', viewport={'width': ancho, 'height': 844 if ancho >= 390 else 640}, service_workers='block', has_touch=True, is_mobile=True)
            c.add_init_script("localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'; localStorage['it27-idioma']='en'")
            pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
            pg.clock.set_fixed_time(hora)
            pg.route('https://api.frankfurter.dev/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{"rates":{"CAD":1.5,"MXN":20.5,"USD":1.08}}'))
            pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo).*'), lambda r: r.abort())
            fila = {'fase': fase, 'utc': hora, 'ancho': ancho, 'tabs': {}}
            try:
                pg.goto(f'{BASE}/web/?demo&asistente', wait_until='load'); pg.wait_for_selector('#app:not([hidden])', timeout=20000); pg.wait_for_timeout(900)
                pg.screenshot(path=os.path.join(SALIDA, f'{fase}_{ancho}_dia_primera_pantalla.png'))
                fila['portada'] = pg.evaluate(PORTADA)
                if fila['portada']:
                    k = fila['portada']['caja']; pg.screenshot(path=os.path.join(SALIDA, f'{fase}_{ancho}_portada.png'), clip={'x': max(0, k['x']), 'y': max(0, k['y']), 'width': min(ancho, k['w']), 'height': min(700, k['h'])}, full_page=True)
                for t in TABS:
                    pg.evaluate(f"document.querySelector('#tabs [data-t={t}]').click()"); pg.wait_for_timeout(450)
                    if pg.evaluate("document.querySelector('main > section:not([hidden])')?.id") != 't-' + t: raise RuntimeError(f'no cambió a {t}')
                    fila['tabs'][t] = pg.evaluate(OBS, t)
                # H19 · sin señal: qué dice la app al perder la red (en demo no hay servidor: solo el aviso)
                pg.evaluate("document.querySelector('#tabs [data-t=dia]').click()"); c.set_offline(True); pg.evaluate("window.dispatchEvent(new Event('offline'))"); pg.wait_for_timeout(600)
                fila['sin_senal'] = pg.evaluate("[...document.querySelectorAll('#offline, #sinred, [role=status], .aviso, #estado')].filter(e => e.getBoundingClientRect().height > 0 && !e.hidden).map(e => e.innerText.trim().slice(0, 120)).filter(Boolean)")
                c.set_offline(False); fila['errores_js'] = errs[:3]
            except Exception as x:
                fila['estado'] = 'BLOCKED'; fila['motivo'] = str(x)[:200]
            res.append(fila); c.close()
    b.close()
json.dump({'base': BASE, 'escenas': ESCENAS, 'anchos': ANCHOS, 'filas': res}, open(os.path.join(SALIDA, 'observaciones.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
for f in res:
    print(f"\n##### {f['fase']} · {f['ancho']} px" + (f" · BLOCKED {f.get('motivo')}" if f.get('estado') else ''))
    if f.get('estado'): continue
    d = f['tabs']['dia']; pt = f.get('portada')
    print('H01 recortados:', {t: v['titulos_recortados'] for t, v in f['tabs'].items() if v['titulos_recortados']}, '| partidas:', {t: v['palabras_partidas'][:3] for t, v in f['tabs'].items() if v['palabras_partidas']})
    print('H02 portada:', json.dumps(pt, ensure_ascii=False)[:420] if pt else None)
    print('H05 flotante tapa:', {t: v.get('fab_tapa') for t, v in f['tabs'].items() if v.get('fab_tapa')})
    print('H06 Edit:', d['edit'], '| H07 días:', d.get('dias'), '| primera actividad en y =', d['primera_actividad_y'], 'de', d['alto_pantalla'])
    print('H09 hotel día:', d['hotel']['botones'], len(d['hotel']['menciones']), 'menciones | pendientes:', f['tabs']['falta']['hotel']['botones'], len(f['tabs']['falta']['hotel']['menciones']), 'menciones | más:', len(f['tabs']['mas']['hotel']['menciones']))
    print('H10 contador:', {t: v['contador'] for t, v in f['tabs'].items() if v['contador']})
    print('H11 encuentro:', d['encuentro']['cajas'], 'cajas;', d['encuentro']['bloques'][:6])
    print('H12 flexible:', d['flexible'][:8], '| reservados:', d['reservado'])
    print('H13 asistente:', {t: v['asistente'] for t, v in f['tabs'].items()})
    print('H14 agregar:', {t: v['agregar'] for t, v in f['tabs'].items() if v['agregar']})
    print('H16 español:', {t: v['espanol'][:8] for t, v in f['tabs'].items() if v['espanol']})
    print('H17 trayectos:', d['trayectos'][:12])
    print('H19 sin señal:', f.get('sin_senal'), '| errores JS:', f.get('errores_js'))
