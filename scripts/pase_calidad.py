"""Compuerta de calidad de Insieme (verificador independiente, 9-dic-2026).

Corre contra la app servida en local, en modo demo, y falla si queda algún hallazgo
del pase de calidad de UI/UX y ergonomía. Cada compuerta dice qué mide y por qué.

  python3 -m http.server 8728 --bind 127.0.0.1      # desde la raíz del proyecto
  python3 scripts/pase_calidad.py                   # sale con 1 si alguna compuerta falla

Capturas en qa_capturas/ (la raíz queda fuera de git por el .gitignore).
Variables: QA_BASE (por defecto http://127.0.0.1:8728); QA_STUBS=1 sirve lo externo
con datos fijos (sin red); QA_MAPLIBRE=<carpeta dist de maplibre-gl> para el mapa sin red.
"""
import json, os, re, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = os.environ.get('QA_BASE', 'http://127.0.0.1:8728').rstrip('/')
RAIZ = Path(__file__).resolve().parent.parent
OUT = RAIZ / 'qa_capturas'; OUT.mkdir(exist_ok=True)
STUBS = os.environ.get('QA_STUBS') == '1'
MAPLIBRE = os.environ.get('QA_MAPLIBRE')
RES = []  # (id, ok, detalle)

def compuerta(cid, desc, ok, detalle=''):
    RES.append((cid, bool(ok), desc, detalle))

def stubs(ctx):
    if not STUBS:
        return
    estilo = json.dumps({'version': 8, 'sources': {}, 'layers': [{'id': 'bg', 'type': 'background', 'paint': {'background-color': '#e9e7e2'}}]})
    def unpkg(r):
        p = Path(MAPLIBRE or '/nada') / r.request.url.split('/dist/')[-1]
        r.fulfill(body=p.read_bytes(), content_type='text/css' if p.suffix == '.css' else 'application/javascript') if p.exists() else r.abort()
    ctx.route('https://unpkg.com/**', unpkg)
    ctx.route('https://esm.sh/**', lambda r: r.fulfill(body='export function createClient(){throw new Error("stub")}', content_type='application/javascript'))
    ctx.route('https://tiles.openfreemap.org/**', lambda r: r.fulfill(body=estilo, content_type='application/json'))
    ctx.route('https://api.frankfurter.dev/**', lambda r: r.fulfill(body='{"base":"EUR","rates":{"CAD":1.61,"MXN":21.4,"USD":1.09}}', content_type='application/json'))
    ctx.route('https://api.open-meteo.com/**', lambda r: r.abort())
    ctx.route('https://upload.wikimedia.org/**', lambda r: r.abort())

# Un elemento de acción tapado más del 25 % por un botón fijo.
TAPADOS = r"""(sel) => {
  const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !e.closest('[hidden]') && getComputedStyle(e).visibility !== 'hidden'; };
  const fijos = ['#fab-as', '#fab-foto', '#hoy'].map(s => document.querySelector(s)).filter(e => e && vis(e));
  const out = [];
  for (const e of document.querySelectorAll(sel)) {
    if (!vis(e)) continue; const r = e.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) continue;
    for (const f of fijos) { const q = f.getBoundingClientRect(); const x = Math.max(0, Math.min(r.right, q.right) - Math.max(r.left, q.left)), y = Math.max(0, Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top));
      if (x * y > .25 * r.width * r.height) out.push(`${(e.innerText || e.getAttribute('aria-label') || e.tagName).trim().slice(0, 28)} ← #${f.id}`); }
  }
  return out;
}"""
ACCIONES = 'main button, main a[href], main summary, main label.boton, main .voto, main .verbo, main input, main select'

CHICOS = r"""() => {
  const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !e.closest('[hidden]'); };
  return [...document.querySelectorAll('main button, main a[href], main summary, main label.boton, main input:not([type=checkbox]), main select')].filter(vis)
    .filter(e => !e.closest('.maplibregl-ctrl, .maplibregl-marker, figcaption'))
    .map(e => { const r = e.getBoundingClientRect(); return { t: (e.innerText || e.getAttribute('aria-label') || e.tagName).trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) }; })
    .filter(x => x.w < 24 || x.h < 24);
}"""

CONTRASTE = r"""() => {
  const lum = c => { const m = c.match(/[\d.]+/g); if (!m) return null; const [r, g, b, a] = m.map(Number); if (a === 0) return null; const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
  const fondo = e => { for (let n = e; n; n = n.parentElement) { const cs = getComputedStyle(n); if (cs.backgroundImage !== 'none' && !cs.backgroundImage.startsWith('url(')) return null; const m = cs.backgroundColor.match(/[\d.]+/g); if (m && (m.length < 4 || +m[3] > .9)) return cs.backgroundColor; } return getComputedStyle(document.body).backgroundColor; };
  const out = [], vistos = new Set(), w = document.createTreeWalker(document.querySelector('#app'), NodeFilter.SHOW_TEXT);
  while (w.nextNode()) {
    const p = w.currentNode.parentElement; if (!p || vistos.has(p) || !w.currentNode.textContent.trim()) continue; vistos.add(p);
    const r = p.getBoundingClientRect(); if (!r.width || p.closest('[hidden], #mapa, [aria-hidden=true], #portada')) continue;
    const cs = getComputedStyle(p), bg = fondo(p); if (!bg) continue;
    const a = lum(cs.color), b = lum(bg); if (a == null || b == null) continue;
    const ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05), fs = parseFloat(cs.fontSize), grande = fs >= 24 || (fs >= 18.66 && +cs.fontWeight >= 700);
    if (ratio < (grande ? 3 : 4.5)) out.push(`${w.currentNode.textContent.trim().slice(0, 24)} (${ratio.toFixed(2)})`);
  }
  return out;
}"""

INGLES_EN_ES = ['Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Daily', 'Open daily', 'Closed ', 'Use two fingers', 'Price', 'tickets', 'last entry']

def main():
    with sync_playwright() as p:
        br = p.chromium.launch(args=['--no-sandbox'])

        def abrir(yo='osv', idioma='en', movil=True, extra='', hash_='', init_extra=''):
            vp = {'width': 390, 'height': 844} if movil else {'width': 1280, 'height': 800}
            ctx = br.new_context(viewport=vp, is_mobile=movil, has_touch=movil, locale='es-MX' if idioma == 'es' else 'en-CA')
            stubs(ctx)
            ctx.add_init_script(f"try{{localStorage.clear();localStorage.setItem('it27-idioma','{idioma}');localStorage.setItem('it27-bienvenida-{yo}','1')}}catch(e){{}};{init_extra}")
            pg = ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.goto(f"{BASE}/web/?demo&asistente{'&yo=lau' if yo == 'lau' else ''}{extra}{hash_}")
            pg.wait_for_function("document.querySelector('#app') && !document.querySelector('#app').hidden", timeout=15000)
            pg.wait_for_timeout(900)
            return ctx, pg, errs

        def pestana(pg, t):
            # ola 3: la cuenta no es pestaña; se abre desde el avatar de la cabecera
            pg.evaluate("document.querySelector('#yo').click()" if t == 'cuenta' else f"document.querySelector('#tabs [data-t={t}]').click()"); pg.wait_for_timeout(350)

        # P1, P2, P4: cinco pestañas, dos personas, dos idiomas
        errores, tapados, chicos = [], set(), set()
        for yo in ('osv', 'lau'):
            for idioma in ('en', 'es'):
                ctx, pg, errs = abrir(yo, idioma)
                for t in ('dia', 'falta', 'comer', 'gastos', 'mas', 'cuenta'):
                    pestana(pg, t)
                    for pos in ('arriba', 'fondo'):
                        pg.evaluate('scrollTo(0,0)' if pos == 'arriba' else 'scrollTo(0,document.documentElement.scrollHeight)'); pg.wait_for_timeout(150)
                        for x in pg.evaluate(TAPADOS, ACCIONES): tapados.add(f'{t}/{pos}: {x}')
                    for x in pg.evaluate(CHICOS): chicos.add(f"{t}: {x['t']} {x['w']}×{x['h']}")
                    if yo == 'osv' and idioma == 'en': pg.evaluate('scrollTo(0,0)'); pg.screenshot(path=str(OUT / f'{t}.png'))
                errores += [f'{yo}/{idioma}: {e}' for e in errs]
                ctx.close()
        compuerta('P1', 'Sin errores de JavaScript en las 5 pestañas (Teo y Mia, en y es)', not errores, '; '.join(errores[:3]))
        compuerta('P2', 'Los botones flotantes (✦, Foto, Hoy) no tapan acciones al llegar ni al fondo', not tapados, '; '.join(sorted(tapados)[:6]))
        compuerta('P4', 'Toda acción mide al menos 24×24 px (WCAG 2.5.8)', not chicos, '; '.join(sorted(chicos)[:6]))

        # P3 escritorio
        ctx, pg, errs = abrir(movil=False)
        pg.mouse.wheel(0, 700); pg.wait_for_timeout(300)
        enc = pg.evaluate("(()=>{const a=document.querySelector('#tabs').getBoundingClientRect(),b=document.querySelector('#dias').getBoundingClientRect();return a.top<b.bottom&&b.top<a.bottom&&b.height>0})()")
        pg.screenshot(path=str(OUT / 'escritorio_scroll.png'))
        compuerta('P3', 'Escritorio: pestañas y tira de días no se enciman al bajar', not enc)
        ctx.close()

        # P5 contraste normal y noche
        malos = []
        for extra in ('', '&vista=noche'):
            ctx, pg, errs = abrir(extra=extra)
            malos += [f"{'noche' if extra else 'día'}: {x}" for x in pg.evaluate(CONTRASTE)]
            ctx.close()
        compuerta('P5', 'Contraste de texto ≥ 4.5:1 (3:1 grande) en Día, normal y noche', not malos, '; '.join(malos[:5]))

        # P6, P7, P12, P13: diálogos, sin señal e interruptores (el organizador, en)
        ctx, pg, errs = abrir(init_extra="window.__geo=0;const g=navigator.geolocation;if(g){const o=g.getCurrentPosition.bind(g);g.getCurrentPosition=(...a)=>{window.__geo++;return o(...a)}}")
        pg.context.set_offline(True); pg.wait_for_timeout(200)
        pg.evaluate("document.querySelector('#nuevo-item').click()"); pg.wait_for_timeout(200)
        pg.fill('#dlg-f [name=txt]', 'Prueba QA'); pg.fill('#dlg-f [name=h]', '15:00')
        pg.click('#dlg-f button.prim'); pg.wait_for_timeout(400)
        guardado = 'Prueba QA' in pg.inner_text('#t-dia')
        conservado = pg.evaluate("document.querySelector('#dlg').open && document.querySelector('#dlg-f [name=txt]')?.value === 'Prueba QA'")
        compuerta('P6', 'Sin señal (de verdad, no solo sin backend), lo tecleado no se pierde: entra a una cola o el formulario sigue abierto', guardado or conservado,
                  'el formulario se cierra y aparece «Offline: that wasn\'t saved»' if not (guardado or conservado) else '')
        if pg.evaluate("document.querySelector('#dlg').open"): pg.evaluate("document.querySelector('#dlg').close('no')"); pg.wait_for_timeout(200)
        pg.context.set_offline(False); pg.wait_for_timeout(200)
        pg.focus('#nuevo-item'); pg.keyboard.press('Enter'); pg.wait_for_timeout(200)
        pg.keyboard.press('Escape'); pg.wait_for_timeout(200)
        foco = pg.evaluate("document.activeElement?.id || document.activeElement?.tagName")
        compuerta('P7', 'Al cerrar un diálogo el foco vuelve al botón que lo abrió', foco == 'nuevo-item', f'foco en {foco}')
        pg.context.grant_permissions(['geolocation']); pg.context.set_geolocation({'latitude': 41.9, 'longitude': 12.48})
        # compartir ubicación solo existe el día en curso: se fija el reloj en el primer día y se repinta
        pg.clock.set_fixed_time('2032-05-03T07:00:00Z'); pg.evaluate("document.querySelector('#dias [data-d=\"3\"]')?.click()"); pg.wait_for_timeout(300)
        pg.evaluate("document.querySelector('#gps')?.click()"); pg.wait_for_timeout(500)
        geo = pg.evaluate('window.__geo')
        compuerta('P12', 'Con «Mi ubicación» apagado, «Compartir mi ubicación» no lee el GPS sin pedir prenderlo', geo == 0, f'getCurrentPosition llamado {geo} vez/veces')
        if pg.evaluate("document.querySelector('#dlg').open"): pg.evaluate("document.querySelector('#dlg').close('x')")
        pestana(pg, 'cuenta')
        pg.context.set_offline(True); pg.wait_for_timeout(200)
        pg.evaluate("document.querySelector('#t-cuenta [data-con=ubicacion]')?.click()"); pg.wait_for_timeout(400)
        falla = pg.evaluate("document.querySelector('#dlg').open"); marcado = pg.evaluate("document.querySelector('#t-cuenta [data-con=ubicacion]')?.checked")
        en_cola = pg.evaluate("(()=>{const b=document.querySelector('#pendientes');return !!b && !b.hidden && /^(Pending|Pendiente) \\(\\d+\\)$/.test(b.textContent.trim())})()")
        # contrato nuevo: el interruptor entra a la cola sin señal (queda prendido y la pastilla dice «Pending (N)»); nunca queda «On» con una alerta de «no se guardó»
        compuerta('P13', 'Sin señal, el interruptor entra a la cola (prendido y con «Pending (N)») o regresa a su estado; nunca queda «On» con la alerta de que no se guardó', not (falla and marcado) and (not marcado or en_cola),
                  'queda «On» con la alerta de que no se guardó' if falla and marcado else ('queda «On» pero sin pastilla de pendiente' if marcado and not en_cola else ''))
        # R1: la alerta de «no se guardó» (ya no sale con el interruptor: ese va a la cola; sale al compartir la ubicación sin señal, que no se encola
        # por ser privada) se cierra con «Listo» y no vuelve a abrirse (regresión de C1)
        pg.context.set_offline(False); pg.wait_for_timeout(600)
        if not pg.evaluate("document.querySelector('#t-cuenta [data-con=ubicacion]')?.checked"): pg.evaluate("document.querySelector('#t-cuenta [data-con=ubicacion]')?.click()"); pg.wait_for_timeout(500)
        pestana(pg, 'dia'); pg.context.grant_permissions(['geolocation']); pg.context.set_geolocation({'latitude': 41.9, 'longitude': 12.48})
        pg.context.set_offline(True); pg.wait_for_timeout(200)
        pg.evaluate("document.querySelector('#gps')?.click()"); pg.wait_for_timeout(900)
        alerta = pg.evaluate("document.querySelector('#dlg').open && /wasn.t saved|no se guard/i.test(document.querySelector('#dlg-f')?.innerText || '')")
        for _ in range(3):
            if pg.evaluate("document.querySelector('#dlg').open"): pg.click('#dlg-f button.prim'); pg.wait_for_timeout(250)
        pg.wait_for_timeout(500)
        compuerta('R1', 'Regresión C1: la alerta se cierra con «Listo» y no se vuelve a abrir', alerta and not pg.evaluate("document.querySelector('#dlg').open"), '' if alerta else 'no apareció la alerta que se iba a probar')
        if pg.evaluate("document.querySelector('#dlg').open"): pg.evaluate("document.querySelector('#dlg').close('x')")
        pg.context.set_offline(False)
        rotos = pg.evaluate("[...document.querySelectorAll('#t-cuenta input[readonly]')].filter(i=>/[?&]t=$/.test(i.value)).length")
        compuerta('P15', 'Más: no se muestran links de conexión sin token (quedan rotos)', rotos == 0, f'{rotos} link(s) terminan en «?t=»')
        ctx.close()

        # P8 pines del mapa ↔ lista; P17 resumen del día sin duraciones inventadas
        ctx, pg, errs = abrir()
        pg.wait_for_timeout(1200)
        pines = pg.evaluate("[...document.querySelectorAll('#mapa .pin:not(.me)')].map(p=>p.textContent.trim()).filter(Boolean)")
        en_lista = pg.evaluate("(ns)=>ns.filter(n=>[...document.querySelectorAll('#dia .paso *')].some(e=>e.children.length===0&&e.textContent.trim()===n))", pines)
        compuerta('P8', 'Cada número de pin del mapa aparece en su paso de la lista', pines and len(en_lista) == len(pines), f'pines {pines}, en la lista {en_lista}')
        sin_dur = pg.evaluate("[...document.querySelectorAll('#dia .paso.osv, #dia .paso.lau')].filter(p=>!/\\d+ ?(h|min)\\b/.test(p.querySelector('.meta')?.textContent||'')).length")
        linea = pg.inner_text('.linea-dia') if pg.query_selector('.linea-dia') else ''
        compuerta('P17', 'El resumen «cada quien por su lado» solo sale si los pasos tienen duración real', not (sin_dur and re.search(r'each on your own|cada quien', linea)), f'{sin_dur} pasos sin duración y dice: «{linea}»')
        ctx.close()

        # P9 textos de recomendaciones; P10 un idioma por pantalla (la otra persona en español)
        recos = json.loads((RAIZ / 'datos' / 'recomendaciones.json').read_text(encoding='utf-8'))
        inv = [r['id'] for r in recos if re.search(r'\bOsv(aldo)?\b', json.dumps(r.get('para_osv', {}), ensure_ascii=False)) or re.search(r'\bLau\b', json.dumps(r.get('para_lau', {}), ensure_ascii=False))]
        compuerta('P9', 'Recomendaciones: la línea de cada quien no habla de quien la lee en tercera persona (textos invertidos)', not inv, ', '.join(inv))
        ctx, pg, errs = abrir('lau', 'es')
        pg.wait_for_timeout(800)
        vis = pg.inner_text('#t-dia') + '\n' + (pestana(pg, 'comer') or pg.inner_text('#t-comer'))
        hay = [w for w in INGLES_EN_ES if w in vis]
        compuerta('P10', 'Con la app en español no aparecen textos de sistema o de datos en inglés (Día y Comer)', not hay, ', '.join(hay))
        ctx.close()

        # P11 progreso falsable; P18 ruido de lugares vetados
        ctx, pg, errs = abrir(hash_='#comer')
        vetados = pg.evaluate("[...document.querySelectorAll('#t-comer .cand.veto b')].map(b=>b.textContent.trim())")
        pestana(pg, 'falta')
        txt = pg.inner_text('#t-falta')
        compuerta('P11', 'Pendientes muestra conteos verificables, no un porcentaje', '%' not in txt, re.search(r'[^\n]*%[^\n]*', txt).group(0) if '%' in txt else '')
        urg = txt.split('Soon')[0] if 'Soon' in txt else txt
        ruido = [v for v in vetados if v in urg]
        compuerta('P18', 'Un lugar ya descartado no aparece como urgente', not ruido, ', '.join(ruido))
        # P16 el título de Comer no lo tapa la figura decorativa
        pestana(pg, 'comer')
        tapa = pg.evaluate("(()=>{const h=document.querySelector('#t-comer>h2');if(!h)return false;const r=document.createRange();r.selectNodeContents(h);const t=r.getBoundingClientRect(),b=h.getBoundingClientRect();return t.right>b.right-52})()")
        compuerta('P16', 'Comer: el título no queda debajo de la figura decorativa', not tapa)
        ctx.close()

        # P14 arnés con las dos personas
        arnes = (RAIZ / 'datos' / 'telefono.html').read_text(encoding='utf-8')
        compuerta('P14', 'datos/telefono.html muestra a Teo y a Mia (yo=lau en el segundo teléfono)', 'yo=lau' in arnes)
        br.close()

    fallas = [r for r in RES if not r[1]]
    for cid, ok, desc, det in sorted(RES, key=lambda r: (r[1], r[0])):
        print(f"{'✓' if ok else '✗'} {cid} {desc}" + (f'\n    {det}' if det and not ok else ''))
    print(f'\n{len(RES) - len(fallas)} de {len(RES)} compuertas pasan.')
    (OUT / 'resultado.json').write_text(json.dumps([{'id': c, 'ok': o, 'desc': d, 'detalle': x} for c, o, d, x in RES], ensure_ascii=False, indent=1), encoding='utf-8')
    sys.exit(1 if fallas else 0)

main()
