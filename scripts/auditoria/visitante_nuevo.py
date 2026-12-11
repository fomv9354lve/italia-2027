# ¿Qué ve y qué recibe alguien SIN cuenta que abre el sitio? Navegador limpio, sin ?demo, sin sesión guardada.
# Es la comprobación pasiva que pidió la revisión externa del 9-dic-2026: «la auditoría no demuestra que un visitante nuevo
# pueda acceder al itinerario». No manda nada: solo abre la página como lo haría cualquiera y mira qué llegó.
# Correr SOLO: python3 scripts/auditoria/visitante_nuevo.py [carpeta_de_salida]   (BASE=https://... para el sitio publicado)
import base64, json, os, re, sys
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright

BASE = os.environ.get('BASE', 'http://localhost:8728')
SALIDA = sys.argv[1] if len(sys.argv) > 1 else None
ok_n = fallas = 0
notas = []
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ✓', n)
    else: fallas += 1; print('  ✗', n, '|', str(extra)[:400])
    notas.append({'prueba': n, 'pasa': bool(c), 'detalle': str(extra)[:400]})

# Los mismos patrones que la guarda de scripts/publicar.sh; los nombres van armados por partes porque el repo no los lleva.
NOMBRE = re.compile(r"\b(" + "|".join(["Os" + "valdo", "La" + "ura", "La" + "u", "Bos" + "ch"]) + r")\b")
CORREO = re.compile(r"[\w.+-]+@[\w-]+\.[a-z]{2,}", re.I)
FECHA = re.compile(r"2027-05-(0[2-9]|1[0-9])")
SECRETO = re.compile(r"sk-ant-[\w-]{10,}|AIza[\w-]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|sb_secret_[\w-]+|service_role|postgres(ql)?://")
JWT = re.compile(r"eyJ[\w-]+\.(eyJ[\w-]+)\.[\w-]+")
CABECERAS = ['content-security-policy', 'x-frame-options', 'x-content-type-options', 'referrer-policy', 'permissions-policy', 'strict-transport-security', 'x-robots-tag']

with sync_playwright() as pw:
    b = pw.chromium.launch()
    c = b.new_context(viewport={'width': 390, 'height': 844}, service_workers='block')
    pg = c.new_page(); recibidas = []
    pg.on('response', lambda r: recibidas.append(r))
    doc = pg.goto(f'{BASE}/web/'); pg.wait_for_timeout(7000)  # 4 s es lo que la app espera a la sesión antes de decidir

    print('Lo que se ve')
    v = pg.evaluate("""() => ({ entrar: !!document.querySelector('#entrar') && !document.querySelector('#entrar').hidden, app: !!document.querySelector('#app') && !document.querySelector('#app').hidden,
      pasos: document.querySelectorAll('.paso').length, dias: document.querySelectorAll('#dias button').length, texto: document.body.innerText.replace(/\\s+/g, ' ').trim().slice(0, 300),
      oculto: (document.querySelector('#app')?.textContent || '').replace(/\\s+/g, ' ').trim().length })""")
    ok('solo aparece la pantalla de entrar; la app no se abre', v['entrar'] and not v['app'], v)
    ok('en la página no hay ni un paso del plan ni un día del viaje, tampoco ocultos', v['pasos'] == 0 and v['dias'] == 0, {'pasos': v['pasos'], 'dias': v['dias']})
    ok('el texto visible no trae nombres, correos ni fechas del viaje', not NOMBRE.search(v['texto']) and not CORREO.search(v['texto']) and not FECHA.search(v['texto']), v['texto'])

    print('Lo que queda guardado en el navegador del visitante')
    g = pg.evaluate("""async () => ({ local: Object.keys(localStorage), bases: (indexedDB.databases ? (await indexedDB.databases()).map(d => d.name) : ['(no se puede listar)']), caches: await caches.keys() })""")
    ok('no hay copia del viaje ni sesión guardada', 'it27cache' not in g['local'] and not any(re.match(r'sb-.*-auth-token$', k) for k in g['local']), g)

    print('Lo que contestó el servidor de datos')
    datos = []
    for r in recibidas:
        u = urlparse(r.url)
        if u.netloc == urlparse(BASE).netloc or not re.search(r'supabase|/rest/v1|/auth/v1|/functions/v1', r.url): continue
        try: cuerpo = r.text()
        except Exception: cuerpo = ''
        filas = None
        try:
            j = json.loads(cuerpo); filas = len(j) if isinstance(j, list) else None
        except Exception: pass
        datos.append({'ruta': u.path, 'estado': r.status, 'filas': filas, 'bytes': len(cuerpo)})
    ok('sin cuenta, ninguna consulta devolvió filas del viaje', not any((d['filas'] or 0) > 0 and '/rest/v1' in d['ruta'] for d in datos), datos)
    print('    consultas hechas sin cuenta:', len(datos), [f"{d['ruta']} → {d['estado']}" for d in datos][:6])

    print('Lo que traen los archivos que se sirven a cualquiera')
    hallazgos = []; revisados = 0
    for r in recibidas:
        u = urlparse(r.url)
        if u.netloc != urlparse(BASE).netloc or not re.search(r'\.(js|mjs|css|html|json|webmanifest)$|/web/$', u.path): continue
        try: t = r.text()
        except Exception: continue
        revisados += 1; ajeno = '/vendor/' in u.path
        if NOMBRE.search(t) and not ajeno: hallazgos.append(f'{u.path}: nombre de pila')
        if CORREO.search(t) and not ajeno: hallazgos.append(f'{u.path}: correo «{CORREO.search(t).group(0)[:3]}…»')
        if FECHA.search(t) and not u.path.endswith('transporte_oficial.json'): hallazgos.append(f'{u.path}: fechas del viaje')
        if SECRETO.search(t): hallazgos.append(f'{u.path}: secreto o llave de servicio')
        for p in JWT.findall(t):
            try:
                rol = json.loads(base64.urlsafe_b64decode(p + '=' * (-len(p) % 4))).get('role')
                if rol not in (None, 'anon'): hallazgos.append(f'{u.path}: llave con rol {rol}')
            except Exception: pass
    ok(f'{revisados} archivos revisados: sin nombres, correos, fechas del viaje, secretos ni llaves de servicio', revisados >= 5 and not hallazgos, hallazgos or f'solo {revisados} archivos')

    print('Cabeceras de seguridad de la página (informativo: dicen qué falta poner)')
    h = {k.lower(): v for k, v in (doc.headers if doc else {}).items()}
    presentes = [k for k in CABECERAS if k in h]; faltan = [k for k in CABECERAS if k not in h]
    print('    presentes:', presentes or 'ninguna'); print('    faltan   :', faltan or 'ninguna')
    notas.append({'prueba': 'cabeceras', 'presentes': {k: h[k][:200] for k in presentes}, 'faltan': faltan})
    b.close()

if SALIDA:
    os.makedirs(SALIDA, exist_ok=True)
    json.dump({'base': BASE, 'pasan': ok_n, 'fallan': fallas, 'notas': notas}, open(os.path.join(SALIDA, 'visitante_nuevo.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(f'{ok_n} de {ok_n + fallas}'); sys.exit(1 if fallas else 0)
