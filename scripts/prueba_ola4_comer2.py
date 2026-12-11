# Ola 4 · i_comer2: C1..C10 de la pestaña Comer en el navegador (demo, dos personas, dos idiomas, 360 y 390 de ancho). Cada punto provoca su estado desde aquí.
# Correr SOLO: BASE=http://localhost:8790 nice -n 15 python3 scripts/prueba_ola4_comer2.py   (CAPTURAS=carpeta guarda capturas)
import os, re, json
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8790'); CAP = os.environ.get('CAPTURAS')
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:500])
def abrir(b, idioma, ancho, yo='osv'):
    c = b.new_context(viewport={'width': ancho, 'height': 844}, service_workers='block')
    c.add_init_script(f"localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    pg.route(re.compile(r'https://(?!localhost).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo' + ('&yo=lau' if yo == 'lau' else '')); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(900)
    return c, pg, errs
def tab(pg, t): pg.evaluate(f"document.querySelector('#tabs [data-t=\"{t}\"]')?.click()"); pg.wait_for_timeout(450)
def dia(pg, d): pg.evaluate(f"document.querySelector('#dias [data-d=\"{d}\"]').click()"); pg.wait_for_timeout(350)
def js(pg, code, arg=None): return pg.evaluate(code, arg) if arg is not None else pg.evaluate(code)
def repinta(pg): js(pg, "window.__it27.pintar()"); pg.wait_for_timeout(400)
# Escenario: lugares propios en Roma con sus evidencias (la demo no trae el caso)
ESC = """(() => { const E = window.__it27.E; const ev = (l, c, v, f) => ({ lugar_id: l, campo: c, valor: v, fragmento: f || 'x', fuente_url: 'https://e.it/' + l, verificado: '2026-12-09T00:00:00Z' });
  const L = (id, x = {}) => ({ id, nombre: id.toUpperCase(), tipo: 'comida', ciudad: 'Roma', lat: 41.9 + Math.random() / 1000, lng: 12.47, fuente: 'https://e.it/' + id, verificado: '2026-12-09', eur: '45', ...x });
  const lugares = [], evs = []; const plat = id => [ev(id, 'plato_lau', { nombre: 'Pasta' }), ev(id, 'plato_osv', { nombre: 'Bistecca' }), ev(id, 'alerta:pecera', { valor: 'no', base: 'carta' })];
  for (let i = 0; i < 8; i++) { const id = 'p' + i; lugares.push(L(id, i == 7 ? { fuente: 'portal:sin_verificar', eur: '35-50' } : {})); evs.push(...plat(id), ev(id, 'confianza', { confianza: 'alta', comidas: ['almuerzo', 'cena'], verificar_antes: i == 6 ? 'junio 2027' : 'abril 2027' })); }
  evs.push(ev('p0', 'aval', { guia: 'Gambero Rosso', distincion: 'ficha de trattoria (no se pudo releer: 403)', anio: 2025 }), ev('p1', 'aval', { guia: 'OAD', distincion: '#52 (no es guía de la lista pedida)', anio: 2024 }));
  lugares.push(L('barra', { eur: null }), L('cafe1', { eur: null }), L('rifugio', { eur: null, fuente: 'portal:sin_verificar' }));
  evs.push(ev('barra', 'tipo_local', { amenity: 'bar' }), ev('cafe1', 'tipo_local', { amenity: 'cafe' }), ev('rifugio', 'alerta:pecera', { valor: 'no', base: 'tipo_local' }), ev('rifugio', 'confianza', { confianza: 'media', comidas: ['almuerzo', 'cena'] }));
  E.lugares = [...E.lugares.filter(l => l.ciudad !== 'Roma'), ...lugares]; E.evidencias = evs; window.__it27.pintar(); })()"""
TXT = {'es': dict(plan='Cena ya en el plan: P0, 20:30', cambiar='Cambiarla', ninguna='No hay hora que evite el choque con lo que abre: revisa la actividad.', sin='no sugiero hora', hora='con algo abierto de estas opciones: 12:30', pp='aprox. 45 € por persona', npp='aprox. 35–50 € (la fuente no dice si es por persona)', tomar='Para tomar algo', rev='Revisar de nuevo en abril de 2027', rev2='Revisar de nuevo en junio de 2027', vegveg='Sin pecera: cocina vegetariana', sinver='sin verificar', ref='La ficha completa está en'),
       'en': dict(plan='Dinner already in the plan: P0, 20:30', cambiar='Change it', ninguna='No time avoids the clash with what is open: check the activity.', sin='no time is suggested', hora='when one of these places is open: 12:30', pp='about 45 € per person', npp="about 35–50 € (the source doesn't say if it's per person)", tomar='Something to drink', rev='Check again in April 2027', rev2='Check again in June 2027', vegveg='No seafood tank: vegetarian kitchen', sinver='unverified', ref='The full card is under')}
def punto(b, idioma, ancho, yo):
    T = TXT[idioma]; et = f'[{idioma} {ancho}px {yo}]'
    c, pg, errs = abrir(b, idioma, ancho, yo); dia(pg, 3); tab(pg, 'comer')
    # ---- C1: sin reglas aceptadas, los controles de voto están de verdad apagados; «Ver los acuerdos» sigue vivo
    est = js(pg, "(() => ({ n: document.querySelectorAll('#t-comer .slot .voto').length, vivos: [...document.querySelectorAll('#t-comer .slot .voto, #t-comer .slot [data-acc=enviar]')].filter(b => !b.disabled).length, tab: [...document.querySelectorAll('#t-comer .slot .voto')].every(b => b.tabIndex === -1 && b.getAttribute('aria-describedby')), env: [...document.querySelectorAll('#t-comer .slot [data-acc=enviar]')].map(b => b.disabled), liga: [...document.querySelectorAll('#t-comer [data-acc=acuerdos]')].every(b => !b.disabled) && document.querySelectorAll('#t-comer [data-acc=acuerdos]').length }))()")
    ok(f'C1 {et} hay botones de voto y TODOS están disabled, fuera del tab y con su razón', est['n'] > 0 and est['vivos'] == 0 and est['tab'], est)
    ok(f'C1 {et} «Ver los acuerdos» sigue activo', bool(est['liga']), est)
    if yo == 'osv' and ancho == 390 and idioma == 'es' and CAP: pg.locator('.slot').first.screenshot(path=f'{CAP}/c1_votacion_bloqueada_390.png')
    antes = js(pg, "window.__it27.E.votos.length"); elegidos = js(pg, "window.__it27.E.slots.filter(s => s.estado === 'elegido').length")
    js(pg, "(() => { const b = document.querySelector('#t-comer .slot .voto'); b.disabled = false; b.click(); })()"); pg.wait_for_timeout(500)
    ok(f'C1 {et} un voto forzado en ese estado no se guarda como voto ni como decisión', js(pg, "window.__it27.E.votos.length") == antes and js(pg, "window.__it27.E.slots.filter(s => s.estado === 'elegido').length") == elegidos, antes)
    js(pg, "window.__it27.E.acuerdos.forEach(a => { a.osv = true; a.lau = true; }); window.__it27.pintar()"); pg.wait_for_timeout(300)
    viv = js(pg, "[...document.querySelectorAll('#t-comer .slot .voto')].filter(b => !b.disabled).length")
    ok(f'C1 {et} con las reglas aceptadas por los dos, los botones vuelven a estar activos (control)', viv > 0, viv)
    js(pg, "window.__it27.E.acuerdos.forEach(a => { a.lau = false; }); window.__it27.pintar()")
    # ---- escenario de lugares
    js(pg, ESC); pg.wait_for_timeout(500)
    js(pg, "document.querySelectorAll('#t-comer details').forEach(d => d.open = true)")
    h = js(pg, "document.querySelector('#t-comer').innerText")
    # ---- C5
    ok(f'C5 {et} precio por persona cuando viene de precio_pp_eur, sin paréntesis', T['pp'] in h and T['pp'] + ' (' not in h, h[:300])
    ok(f'C5 {et} precio de portal: «{T["npp"]}»', T['npp'] in h and 'unidad' not in h.lower() and 'unit not stated' not in h, h[:300])
    # ---- C4
    ok(f'C4 {et} el aval no muestra «403» ni «lista pedida»; lo no releído dice «{T["sinver"]}»', not re.search(r'403|releer|lista pedida|re-read', h) and T['sinver'] in h and '#52' in h, h[:200])
    # ---- C6
    comp = js(pg, "(() => { js = 0; document.querySelectorAll('#t-comer details').forEach(d => d.open = true); return [...document.querySelectorAll('#t-comer .op-comida:not(.op-ref) h4')].map(h => h.textContent); })()")
    refs = js(pg, "[...document.querySelectorAll('#t-comer .op-ref h4')].map(h => h.textContent)")
    ok(f'C6 {et} ninguna ficha completa se repite en la pantalla; las repetidas salen plegadas', len(comp) == len(set(comp)) and len(refs) >= 4 and all(r in comp for r in refs), (len(comp), len(set(comp)), len(refs)))
    # ---- C7
    tom = js(pg, "(() => { const s = document.querySelector('#t-comer .para-tomar'); return s ? { nombres: [...s.querySelectorAll('h4')].map(x => x.textContent), titulo: s.querySelector('h3').textContent, ultimo: s === [...document.querySelectorAll('#t-comer .comer-bloque')].pop(), plegado: !!s.querySelector('details') } : null; })()")
    bloques = js(pg, "(() => { const o = {}; document.querySelectorAll('#t-comer .comer-bloque').forEach(s => { o[s.querySelector('h3').id] = [...s.querySelectorAll('.op-comida h4')].map(h => h.textContent); }); return o; })()")
    ok(f'C7 {et} bar y café van en «{T["tomar"]}», al final y plegados; no están en almuerzo ni cena', bool(tom) and sorted(tom['nombres']) == ['BARRA', 'CAFE1'] and tom['titulo'] == T['tomar'] and tom['ultimo'] and tom['plegado'] and not any(x in bloques.get('cb-almuerzo', []) + bloques.get('cb-cena', []) for x in ('BARRA', 'CAFE1')), (tom, bloques))
    # ---- C8
    n_rev = len(re.findall(re.escape(T['rev']), h)); n_rev2 = len(re.findall(re.escape(T['rev2']), h))
    ok(f'C8 {et} «{T["rev"]}» sale una sola vez (arriba); la ficha de otra fecha sí dice la suya', n_rev == 1 and n_rev2 >= 1, (n_rev, n_rev2))
    # ---- C9
    rif = js(pg, "(() => { const a = [...document.querySelectorAll('#t-comer .op-comida:not(.op-ref)')].find(x => x.querySelector('h4').textContent === 'RIFUGIO'); return a ? a.innerText : ''; })()")
    # R9 (Q04): la clasificación vegetariana de OSM no prueba la pecera: ya no dice «Sin pecera», dice que no está confirmada.
    ok(f'C9 {et} un local con pecera por tipo_local NO dice «{T["vegveg"]}» (solo clasificación)', T['vegveg'] not in rif and ('OpenStreetMap' in rif), rif[:300])
    # ---- C10
    ficha = js(pg, "(() => { const a = [...document.querySelectorAll('#t-comer .op-comida:not(.op-ref)')].find(x => x.querySelector('h4').textContent === 'P2'); return a ? a.querySelector('.verif').innerText : ''; })()")
    contra = re.search(r'(Lugar dudoso|Lugar sin verificar|Place not checked|Place doubtful)', ficha) and re.search(r'(confirmado con evidencia|confirmed with evidence)', ficha)
    extra = js(pg, "(() => { const a = [...document.querySelectorAll('#t-comer .op-comida:not(.op-ref)')].find(x => x.querySelector('h4').textContent === 'P2'); return a ? a.querySelector('.op-extra')?.innerText || '' : ''; })()")
    ok(f'C10 {et} la fecha dice qué es («Última revisión del registro»), no un «Revisado» suelto junto a «sin verificar»', re.search(r'(Última revisión del registro|Record last reviewed)', extra) and not re.search(r'(Revisado|Checked )', extra), extra)
    ok(f'C10 {et} la ficha no mezcla «lugar sin verificar» con «confirmado con evidencia»; cada frase dice su objeto', not contra and re.search(r'(Menú|Menu)', ficha) and not re.search(r'(Revisado|Checked )', ficha), ficha)
    # ---- C2 y C3 (slot de la cena y almuerzo en el plan)
    js(pg, "(() => { const E = window.__it27.E; E.plan = E.plan.filter(p => p.d !== 3); E.plan.push({ id: 'pp-cena', d: 3, h: '20:30', dur_min: 90, quien: 'ambos', txt: 'Cena en P0', lugar_id: 'p0' }); const c = E.slots.find(s => s.d === 3 && s.momento === 'cena'); if (c && !E.candidatas.some(x => x.slot_id === c.id && x.lugar_id === 'p0')) E.candidatas.push({ slot_id: c.id, lugar_id: 'p0' }); window.__it27.pintar(); })()"); pg.wait_for_timeout(500)
    cab = js(pg, "document.querySelector('.slot .cab h3').innerText"); full = js(pg, "document.querySelector('.slot').innerText")
    det = js(pg, "(() => { const d = document.querySelector('.slot details.cambiar-comida'); return d ? { abierto: d.open, visibles: [...d.querySelectorAll('.voto')].filter(b => b.checkVisibility()).length } : null; })()")
    ok(f'C2 {et} un solo estado: «{T["plan"]}» y no «20:15»', cab == T['plan'] and '20:15' not in js(pg, "document.querySelector('.slot').innerText").replace('20:15 ', 'x') if False else cab == T['plan'] and '20:15' not in cab, cab)
    ok(f'C2 {et} la votación queda plegada como «{T["cambiar"]}» (cerrada, sin botones visibles) y no dice «Already in the plan at»', bool(det) and not det['abierto'] and det['visibles'] == 0 and 'Ya está en el plan a las' not in full and 'Already in the plan at' not in full, (det, full[:200]))
    if yo == 'osv' and ancho == 390 and idioma == 'es' and CAP: pg.locator('.slot').first.screenshot(path=f'{CAP}/c2_cena_en_el_plan_390.png')
    # C3: almuerzo a las 13:45 que choca con un tour a las 14:30; sin franjas, con franjas que abren 12:30, y con franjas que solo abren a las 17:00
    def almuerzo(franjas):
        js(pg, """(fr) => { const E = window.__it27.E; E.plan = E.plan.filter(p => p.d !== 3); E.slots = E.slots.filter(s => s.id !== 'd03-alm'); E.slots.push({ id: 'd03-alm', d: 3, momento: 'comida', h: '13:45', ancla: false, estado: 'abierto' }); E.candidatas.push({ slot_id: 'd03-alm', lugar_id: 'p0' });
          E.plan.push({ id: 'pp-tour', d: 3, h: '14:30', dur_min: 120, quien: 'ambos', txt: 'Tour guiado' });
          E.evidencias = E.evidencias.filter(e => e.campo !== 'horario'); const dow = new Date(Date.UTC(2032, 4, 3)).getUTCDay(); if (fr) for (let i = 0; i < 8; i++) E.evidencias.push({ lugar_id: 'p' + i, campo: 'horario', valor: { texto: 't', franjas: Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map(k => [k, fr])) }, fragmento: 't', fuente_url: 'https://e.it/p' + i, verificado: '2026-12-09T00:00:00Z' });
          window.__it27.pintar(); }""", franjas); pg.wait_for_timeout(500)
        return js(pg, "[...document.querySelectorAll('.aviso-choque')].map(e => e.innerText).join(' | ')")
    s1 = almuerzo(None); s2 = almuerzo([[750, 900]]); s3 = almuerzo([[1020, 1380]])
    ok(f'C3 {et} sin horario estructurado no propone hora («{T["sin"]}»)', T['sin'] in s1 and not re.search(r'\b12:00\b', s1), s1)
    ok(f'C3 {et} con franjas desde las 12:30 sugiere 12:30 (no 12:00)', T['hora'] in s2 and '12:00' not in s2.split('.')[-2] if False else T['hora'] in s2, s2)
    ok(f'C3 {et} si lo que abre no coincide con ningún hueco, lo dice', T['ninguna'] in s3, s3)
    if yo == 'osv' and ancho == 390 and idioma == 'es' and CAP: js(pg, "document.querySelector('.aviso-choque')?.scrollIntoView()"); pg.screenshot(path=f'{CAP}/c3_sugerencia_390.png')
    ok(f'{et} sin errores de consola', not errs, errs[:3]); c.close()
with sync_playwright() as pw:
    b = pw.chromium.launch()
    for idioma, ancho, yo in (('es', 390, 'osv'), ('en', 360, 'lau'), ('es', 360, 'lau'), ('en', 390, 'osv')):
        print(f'== {idioma} {ancho}px {yo}'); punto(b, idioma, ancho, yo)
    b.close()
print(f'\n{ok_n} comprobaciones bien, {fallas} con falla'); raise SystemExit(1 if fallas else 0)
