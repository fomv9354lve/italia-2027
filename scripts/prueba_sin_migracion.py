# La versión nueva de la app se publica ANTES de aplicar las migraciones de la ola 1: contra una base que todavía no tiene las columnas nuevas,
# cada formulario debe guardar sin error (ninguna columna desconocida viaja al servidor) y sin dejar nada atorado en la cola.
# Contra un Supabase LOCAL real (Docker, puerto 55421) con la cuenta de prueba a@prueba.local; mismos requisitos que prueba_red_vuelve.py.
# La prueba se salta sola las columnas que la base ya tenga: sirve antes y después de migrar. Lo que crea lo quita al terminar.
# Correr SOLO: BASE=http://localhost:8767 python3 scripts/prueba_sin_migracion.py "$PWD"
import json, os, re, sys, time, urllib.request, urllib.error, urllib.parse
from playwright.sync_api import sync_playwright
RAIZ, API = sys.argv[1], 'http://127.0.0.1:55421'
BASE = os.environ.get('BASE', 'http://localhost:8728')
ANON = re.search(r"ANON = '([^']+)'", open(f'{RAIZ}/scripts/prueba_contrato_local.py', encoding='utf-8').read()).group(1)
CLAVE = re.search(r"CLAVE = '([^']+)'", open(f'{RAIZ}/scripts/prueba_dos_cuentas_ui.py', encoding='utf-8').read()).group(1)
def sesion(email):
    r = urllib.request.Request(API + '/auth/v1/token?grant_type=password', data=json.dumps({'email': email, 'password': CLAVE}).encode(), headers={'apikey': ANON, 'content-type': 'application/json'})
    j = json.load(urllib.request.urlopen(r)); j['expires_at'] = int(time.time()) + j['expires_in']; return j
S = sesion('a@prueba.local'); CAB = {'apikey': ANON, 'authorization': 'Bearer ' + S['access_token'], 'content-type': 'application/json', 'prefer': 'return=representation'}
def rest(metodo, ruta, cuerpo=None):
    return json.load(urllib.request.urlopen(urllib.request.Request(API + '/rest/v1/' + ruta, method=metodo, data=json.dumps(cuerpo).encode() if cuerpo is not None else None, headers=CAB)))
def hay_col(t, c):
    try: rest('GET', f'{t}?select={c}&limit=1'); return True
    except urllib.error.HTTPError: return False
NUEVAS = {'hoteles': ['cancela_hasta', 'habitaciones', 'huespedes', 'telefono', 'enlace'], 'traslados': ['estacion_sale', 'estacion_llega', 'numero_servicio', 'pagado'], 'plan': ['costo_eur', 'enlace', 'llega_h', 'llega_quien'], 'pagos': ['categoria']}
FALTAN = {t: [c for c in cs if not hay_col(t, c)] for t, cs in NUEVAS.items()}
print('columnas de la ola 1 que esta base aún no tiene:', {t: c for t, c in FALTAN.items() if c} or 'ninguna (base ya migrada)')
ok = fallas = 0
def chk(n, c, extra=''):
    global ok, fallas
    if c: ok += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:320])
MARCA = 'ZZ sin migracion ' + time.strftime('%H%M%S')
CFG = f"export const SUPABASE_URL = '{API}';\nexport const SUPABASE_ANON = '{ANON}';\n"
# Llena lo obligatorio que esté vacío con un valor válido para su tipo; devuelve los nombres de los campos del formulario.
LLENA = """(marca) => { const f = document.querySelector('#dlg-f'); const nombres = [];
  for (const e of f.querySelectorAll('input, select, textarea')) { if (e.name) nombres.push(e.name); if (e.type === 'hidden' || e.disabled || !e.required || e.value) continue;
    if (e.tagName === 'SELECT') { const o = [...e.options].find(o => o.value); if (o) e.value = o.value; }
    else if (e.type === 'date') e.value = e.min || e.max || new Date().toISOString().slice(0, 10);
    else if (e.type === 'time') e.value = '10:00';
    else if (e.type === 'number') e.value = e.min && +e.min > 0 ? e.min : '1';
    else e.value = marca;
    e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }
  return [...new Set(nombres)]; }"""
with sync_playwright() as p:
    b = p.chromium.launch(); errs = []; malas = []; cuerpos = []
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block', locale='en-US')
    ctx.route('**/web/config.js', lambda r: r.fulfill(status=200, content_type='text/javascript', body=CFG))
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
    def resp(r):
        if '/rest/v1/' in r.url and r.request.method in ('POST', 'PATCH', 'DELETE'):
            cuerpos.append((r.request.method, r.url.split('/rest/v1/')[1][:60], r.status, (r.request.post_data or '')[:600]))
            if r.status >= 400: malas.append(f'{r.status} {r.request.method} {r.url.split("/rest/v1/")[1][:70]} · {(r.request.post_data or "")[:200]}')
    pg.on('response', resp)
    pg.goto(f'{BASE}/web/'); pg.evaluate("s => { localStorage.clear(); localStorage.setItem('sb-127-auth-token', JSON.stringify(s)); localStorage.setItem('it27-idioma', 'en'); localStorage.setItem('it27-bienvenida-osv', '1'); localStorage.setItem('it27-bienvenida-lau', '1'); }", S)
    pg.goto(f'{BASE}/web/'); pg.wait_for_selector('#app:not([hidden])', timeout=30000); pg.wait_for_timeout(1500)
    tab = lambda t: (pg.evaluate(f"document.querySelector('#tabs [data-t={t}]').click()"), pg.wait_for_timeout(500))
    def guardar(titulo, tabla, campo_texto, filtro):
        """Con el formulario abierto: revisa que no ofrezca columnas que la base no tiene, llena, guarda y comprueba que la fila llegó."""
        n0 = len(malas); pg.wait_for_selector('#dlg[open] #dlg-f', timeout=8000)
        nombres = pg.evaluate(LLENA, MARCA); sobran = [c for c in FALTAN.get(tabla, []) if c in nombres]
        chk(f'{titulo}: el formulario no ofrece campos de columnas que la base no tiene', not sobran, sobran)
        if campo_texto: pg.fill(f'#dlg-f [name={campo_texto}]', MARCA)
        pg.click('#dlg-f .dos .prim'); pg.wait_for_timeout(2500)
        aviso = pg.evaluate("document.querySelector('#dlg[open] .aviso, #dlg[open] [role=alert]')?.innerText || ''")
        filas = rest('GET', f'{tabla}?select=*&{filtro}=eq.' + urllib.parse.quote(MARCA) + '&borrado=is.null')
        enviadas = [c for m, u, st, cuerpo in cuerpos if u.startswith(tabla) for c in FALTAN.get(tabla, []) if f'"{c}"' in cuerpo]
        chk(f'{titulo}: se guardó en la base (1 fila) sin respuesta de error del servidor', len(filas) == 1 and len(malas) == n0, (len(filas), malas[n0:], aviso))
        chk(f'{titulo}: no viajó ninguna columna que la base no tiene', not enviadas, enviadas)
        chk(f'{titulo}: nada queda en cola ni se avisa de un cambio sin guardar', pg.evaluate("document.querySelector('#pendientes')?.hidden !== false") and "couldn't be saved" not in (pg.evaluate("document.querySelector('#toast')?.innerText || ''")), pg.evaluate("(document.querySelector('#pendientes')?.innerText || '') + ' | ' + (document.querySelector('#toast')?.innerText || '')"))
        if pg.evaluate("document.querySelector('#dlg')?.open"): pg.evaluate("document.querySelector('#dlg').close()")
        return filas
    print('1 Hotel a mano (tabla vacía: no hay filas de dónde deducir columnas)')
    tab('mas'); pg.evaluate("document.querySelector('#t-mas [data-sub=stays]').click()"); pg.wait_for_timeout(300); pg.evaluate("document.querySelector('#n-hotel').click()"); pg.wait_for_timeout(600)
    pg.evaluate("document.querySelector('#bh-mano').click()"); pg.wait_for_timeout(500)
    hot = guardar('hotel', 'hoteles', 'nombre', 'nombre')
    print('2 Traslado')
    tab('mas'); pg.evaluate("document.querySelector('#t-mas [data-sub=transport]').click()"); pg.wait_for_timeout(300); pg.evaluate("document.querySelector('#n-tras').click()"); pg.wait_for_timeout(600)
    tras = guardar('traslado', 'traslados', 'de', 'de')
    print('3 Tarea')
    tab('falta'); pg.evaluate("document.querySelector('#n-tarea-p').click()"); pg.wait_for_timeout(600)
    tar = guardar('tarea', 'tareas', 'txt', 'txt')
    print('4 Actividad del día: crear y después editar la hora')
    tab('dia'); pg.evaluate("document.querySelector('#nuevo-item').click()"); pg.wait_for_timeout(600)
    act = guardar('actividad', 'plan', 'txt', 'txt')
    if act:
        n0 = len(malas); pg.evaluate("id => { const b = document.querySelector(`#dia [data-plan=\"${id}\"]`); if (b) b.click(); }", act[0]['id']); pg.wait_for_timeout(600)
        if pg.evaluate("!!document.querySelector('#dlg[open] #dlg-f [name=h]')"):
            pg.fill('#dlg-f [name=h]', '17:25'); pg.click('#dlg-f .dos .prim'); pg.wait_for_timeout(2500)
            f2 = rest('GET', 'plan?select=h,txt,borrado&id=eq.' + act[0]['id'])
            chk('actividad: al editar la hora, el cambio llega a la base sin error', f2 and str(f2[0]['h']).startswith('17:25') and len(malas) == n0, (f2, malas[n0:]))
            if pg.evaluate("document.querySelector('#dlg')?.open"): pg.evaluate("document.querySelector('#dlg').close()")
        else: chk('actividad: se pudo abrir «Editar» de la fila recién creada', False, pg.evaluate("[...document.querySelectorAll('#dia .paso')].map(p => p.outerHTML.slice(0, 200)).slice(0, 3)"))
    print('5 Pago a mano')
    tab('gastos'); pg.evaluate("document.querySelector('#n-pago').click()"); pg.wait_for_timeout(600)
    if pg.evaluate("!!document.querySelector('#dlg-f [name=monto]')"): pg.fill('#dlg-f [name=monto]', '12.34')
    pago = guardar('pago', 'pagos', 'comercio', 'comercio')
    chk('sin errores de página', not errs, errs[:3])
    print('   escrituras vistas:', [(m, u.split('?')[0], st) for m, u, st, _ in cuerpos])
    b.close()
ahora = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
for t, filtro in (('hoteles', 'nombre'), ('traslados', 'de'), ('tareas', 'txt'), ('plan', 'txt'), ('pagos', 'comercio')):
    try:
        for f in rest('GET', f'{t}?select=id&{filtro}=eq.' + urllib.parse.quote(MARCA) + '&borrado=is.null'): rest('PATCH', f'{t}?id=eq.{f["id"]}', {'borrado': ahora})
    except Exception as e: print('   limpieza', t, str(e)[:80])
print(f'{ok} de {ok + fallas}'); sys.exit(1 if fallas else 0)
