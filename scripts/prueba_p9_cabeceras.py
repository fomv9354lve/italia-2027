# Road to 9.0 · B04.4: el paquete que arma `publicar.sh --armar` lleva las cabeceras de seguridad, y la app sigue cargando con ellas.
# Sirve el paquete armado aplicando su propio archivo _headers (como Cloudflare Pages), abre la demo (mapa, fotos remotas, pestañas)
# y cuenta los incumplimientos de la política: la CSP completa va en modo solo informe (no bloquea), así que se informan los orígenes
# que faltarían y no debe haber ninguno de la propia app; la CSP que SÍ se aplica (frame-ancestors, object-src, base-uri) no debe romper nada.
# Correr: nice -n 15 python3 scripts/prueba_p9_cabeceras.py   (usa el puerto 8861 y una carpeta temporal)
import http.server, os, re, socketserver, subprocess, sys, tempfile, threading
from playwright.sync_api import sync_playwright
RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..')); PUERTO = int(os.environ.get('PUERTO', '8861')); fallas = []; hechas = 0
def ok(n, c, extra=''):
    global hechas; hechas += 1; print(('  ✓ ' if c else '  ✗ ') + n + ('' if c else f'   {extra}'))
    if not c: fallas.append(n)
D = os.path.join(tempfile.mkdtemp(prefix='insieme_pkg_'), 'paquete')
r = subprocess.run(['bash', os.path.join(RAIZ, 'scripts/publicar.sh'), '--armar', D], capture_output=True, text=True, cwd=RAIZ)
ok('el paquete se arma sin publicar y con revisión limpia', r.returncode == 0 and 'Revisión limpia' in r.stdout, r.stdout[-200:] + r.stderr[-200:])
H = open(os.path.join(D, '_headers'), encoding='utf-8').read()
# v53 (SEG-03): la CSP completa ya se APLICA (antes iba en modo informe); frame-ancestors va dentro de ella.
ok('B04.4 _headers del paquete lleva la política de contenido, aplicada', re.search(r"(?m)^\s*Content-Security-Policy: .*frame-ancestors 'none'", H) is not None and 'Report-Only' not in H)
ok('B04.4 _headers lleva nosniff, Referrer-Policy y Permissions-Policy', all(x in H for x in ('X-Content-Type-Options: nosniff', 'Referrer-Policy:', 'Permissions-Policy:')))
ok('B04.4 _headers conserva el noindex en el mismo bloque «/*»', 'X-Robots-Tag: noindex, nofollow' in H and H.count('\n/*') + H.startswith('/*') == 1, H[:80])
# reglas del archivo: bloques «ruta» y líneas con sangría «Nombre: valor»
reglas = []; ruta = None
for l in H.split('\n'):
    if not l.strip() or l.lstrip().startswith('#'): continue
    if not l.startswith((' ', '\t')): ruta = l.strip(); continue
    n, _, v = l.strip().partition(':'); reglas.append((ruta, n.strip(), v.strip()))
def cab(path):
    out = {}
    for ru, n, v in reglas:
        pat = re.escape(ru).replace(r'\*', '.*') if '*' in ru else re.escape(ru)
        if re.fullmatch(pat, path): out[n] = (out[n] + ', ' + v) if n in out else v
    return out
class M(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a, **k): super().__init__(*a, directory=D, **k)
    def end_headers(s):
        for n, v in cab(s.path.split('?')[0]).items(): s.send_header(n, v)
        super().end_headers()
    def log_message(s, *a): pass
socketserver.TCPServer.allow_reuse_address = True; socketserver.TCPServer.request_queue_size = 128  # el navegador pide decenas de archivos a la vez; con 5 en espera, macOS corta conexiones
srv = socketserver.ThreadingTCPServer(('127.0.0.1', PUERTO), M); threading.Thread(target=srv.serve_forever, daemon=True).start()
viol = []; err = []
try:
    with sync_playwright() as p:
        b = p.chromium.launch(); ctx = b.new_context(viewport={'width': 390, 'height': 800}); ctx.add_init_script("localStorage.setItem('it27-idioma','es');localStorage.setItem('it27d-idioma','es');document.addEventListener('securitypolicyviolation', e => { (window.__viol = window.__viol || []).push(e.effectiveDirective + ' ' + e.blockedURI + ' ' + e.disposition); });")
        pg = ctx.new_page(); pg.on('pageerror', lambda e: err.append(str(e)))
        resp = pg.goto(f'http://127.0.0.1:{PUERTO}/web/?demo'); pg.wait_for_selector('#app:not([hidden])', timeout=20000); pg.wait_for_timeout(1500)
        ok('la respuesta trae la CSP aplicada y las cabeceras', 'frame-ancestors' in (resp.headers.get('content-security-policy') or '') and resp.headers.get('x-content-type-options') == 'nosniff', resp.headers)
        for t in ('dia', 'falta', 'comer', 'gastos', 'mas'):
            pg.evaluate(f"document.querySelector('#tabs [data-t={t}]').click()"); pg.wait_for_timeout(700)
        pg.evaluate("document.querySelector('#tabs [data-t=dia]').click()"); pg.wait_for_timeout(2500)   # el mapa del día pide estilo y teselas
        viol = pg.evaluate('window.__viol || []')
        ok('la app carga y pinta las cinco pestañas con la política puesta', pg.is_visible('#app') and not err, err[:2])
        b.close()
finally:
    srv.shutdown()
aplicadas = [v for v in viol if v.endswith('enforce')]
informe = sorted({v.rsplit(' ', 1)[0] for v in viol if v.endswith('report')})
ok('ninguna regla APLICADA (la que sí bloquea) se incumple', not aplicadas, aplicadas)
print('  · incumplimientos en modo informe (no bloquean):', informe if informe else 'ninguno')
ok('ningún origen de la propia app falta en la política (fotos, mapa, Supabase, tipo de cambio, clima)', not [v for v in informe if re.search(r'wikimedia|openfreemap|supabase|frankfurter|open-meteo|photon', v)], informe)
print(f'\n{hechas - len(fallas)} de {hechas} pruebas pasaron'); sys.exit(1 if fallas else 0)
