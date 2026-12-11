# Auditoría · barrido temporal (sección 12 del protocolo de GPT del 9-dic-2026).
# Fija el reloj en 12 momentos (de 145 días antes al día después del viaje) y en 3 zonas horarias del teléfono, abre la pestaña Day
# del demo (viaje ficticio del 3 al 18 de mayo de 2032) y registra qué enseña la app: cuenta regresiva, día elegido, botón Today,
# marca «Now», controles en vivo (bloque de reencuentro, +5/+10/+15, aviso de GPS, compartir ubicación) y la etiqueta del clima.
# Luego contrasta contra lo esperado. No arregla nada. Correr: python3 scripts/auditoria/barrido_temporal.py [carpeta_salida]
import os, re, sys, json
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8728')
SALIDA = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), '..', '..', 'docs', 'auditoria_2026-12-09', 'evidencia', 'temporal')
os.makedirs(SALIDA, exist_ok=True)
# (id, descripción, instante UTC, fase, día de viaje esperado en Roma o None)
MOMENTOS = [
    ('T-145', '145 días antes', '2031-12-10T18:00:00Z', 'antes', None),
    ('T-30', '30 días antes', '2032-04-03T10:00:00Z', 'antes', None),
    ('T-7', '7 días antes', '2032-04-26T10:00:00Z', 'antes', None),
    ('T-1', '1 día antes', '2032-05-02T10:00:00Z', 'antes', None),
    ('D1-0600', 'primer día, antes del primer vuelo (06:00 Roma)', '2032-05-03T04:00:00Z', 'durante', 3),
    ('D1-1050', 'primer día, 10 min antes del reencuentro de las 11:00', '2032-05-03T08:50:00Z', 'durante', 3),
    ('D1-1120', 'primer día, 20 min después del reencuentro', '2032-05-03T09:20:00Z', 'durante', 3),
    ('D1-1530', 'primer día, a media actividad (15:30 Roma)', '2032-05-03T13:30:00Z', 'durante', 3),
    ('D1-2359', 'primer día, 23:59:30 de Roma', '2032-05-03T21:59:30Z', 'durante', 3),
    ('D2-0000', 'segundo día, 00:00:30 de Roma', '2032-05-03T22:00:30Z', 'durante', 4),
    ('D16', 'último día (10:00 Roma)', '2032-05-18T08:00:00Z', 'durante', 18),
    ('T+1', 'día después del viaje', '2032-05-19T08:00:00Z', 'despues', None),
]
ZONAS = ['America/Monterrey', 'America/Toronto', 'Europe/Rome']
LEER = r"""
() => {
  const vis = e => { if (!e) return false; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden' && !e.hidden; };
  const t = document.querySelector('#t-dia')?.innerText || '', cab = document.querySelector('header')?.innerText || '';
  const cuentas = [...(cab + '\n' + t).matchAll(/(\d+)\s+days?\s+(to go|left)/gi)].map(m => m[0]);
  return {
    sub: document.querySelector('#sub')?.textContent.trim() || '',
    cuentas_regresivas: cuentas,
    dia_elegido: +document.querySelector('#dias .on')?.dataset.d || null,
    boton_today: vis(document.querySelector('#hoy')),
    marca_now: [...document.querySelectorAll('.hj-ahora')].filter(vis).map(e => e.textContent.trim()),
    bloques_reencuentro: [...document.querySelectorAll('.re-caja')].filter(vis).length,
    botones_tarde: [...document.querySelectorAll('[data-re="tarde"]')].filter(vis).length,
    reloj_en_reencuentro: [...document.querySelectorAll('.re-caja')].filter(vis).map(e => (e.innerText.match(/now[^\n]*/i) || [''])[0]).filter(Boolean),
    aviso_gps: /no recent location|no data/i.test(t),
    compartir_ubicacion: vis(document.querySelector('#gps')),
    clima: (document.querySelector('#portada')?.innerText || document.querySelector('#cab-dia')?.innerText || '').match(/[^\n]*\d+°[^\n]*\n?[^\n]*/)?.[0]?.replace(/\n/g, ' · ') || '',
    aviso_hotel: (t.match(/no hotel/gi) || []).length,
  };
}
"""
filas = []
with sync_playwright() as p:
    b = p.chromium.launch()
    for zona in ZONAS:
        for (mid, desc, hora, fase, dia) in MOMENTOS:
            c = b.new_context(timezone_id=zona, viewport={'width': 390, 'height': 844}, service_workers='block', has_touch=True, is_mobile=True)
            c.add_init_script("localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'; localStorage['it27-idioma']='en'")
            pg = c.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
            pg.clock.set_fixed_time(hora)
            pg.route('https://api.frankfurter.dev/**', lambda r: r.fulfill(status=200, content_type='application/json', body='{"rates":{"CAD":1.5,"MXN":20.5,"USD":1.08}}'))
            pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo).*'), lambda r: r.abort())
            fila = {'momento': mid, 'descripcion': desc, 'utc': hora, 'zona_del_telefono': zona, 'fase': fase, 'dia_esperado': dia}
            try:
                pg.goto(f'{BASE}/web/?demo&asistente', wait_until='load'); pg.wait_for_selector('#app:not([hidden])', timeout=15000); pg.wait_for_timeout(800)
                fila.update(pg.evaluate(LEER)); fila['errores_js'] = errs[:2]
                if zona == 'America/Monterrey': pg.screenshot(path=os.path.join(SALIDA, f'{mid}.png'))
                # mismo momento, mirando el primer día del viaje (planeación de un día futuro o pasado)
                pg.evaluate("document.querySelector('#dias [data-d=\"3\"]').click()"); pg.wait_for_timeout(350)
                fila['viendo_dia_3'] = pg.evaluate(LEER)
                # y mirando un día FUTURO respecto a cualquier hoy del viaje salvo el último (planeación durante el viaje)
                pg.evaluate("document.querySelector('#dias [data-d=\"17\"]').click()"); pg.wait_for_timeout(350)
                fila['viendo_dia_17'] = pg.evaluate(LEER)
            except Exception as x:
                fila['estado'] = 'BLOCKED'; fila['motivo'] = str(x)[:160]
            filas.append(fila); c.close()
    b.close()

# Lo esperado (de los dos encargos): fuera del viaje, cero controles en vivo; una sola cuenta regresiva; durante el viaje el día
# elegido es el de Roma sin importar la zona del teléfono; el reloj «Now» solo en el día en curso.
def vivos(x): return {k: x.get(k) for k in ('bloques_reencuentro', 'botones_tarde', 'aviso_gps', 'compartir_ubicacion') if x.get(k)}
checks = []
def anota(cid, que, fila, ok, visto): checks.append({'id': cid, 'que': que, 'momento': fila['momento'], 'zona': fila['zona_del_telefono'], 'estado': 'PASS' if ok else 'FAIL', 'visto': visto})
for f in filas:
    if f.get('estado') == 'BLOCKED': checks.append({'id': 'TMP-00', 'que': 'la app arranca', 'momento': f['momento'], 'zona': f['zona_del_telefono'], 'estado': 'BLOCKED', 'visto': f.get('motivo')}); continue
    if f['fase'] in ('antes', 'despues'):
        anota('TMP-01', 'fuera del viaje no hay controles en vivo (reencuentro, +5/+10/+15, GPS, compartir ubicación)', f, not vivos(f) and not vivos(f['viendo_dia_3']), {'al_abrir': vivos(f), 'viendo_dia_3': vivos(f['viendo_dia_3'])})
        anota('TMP-02', 'fuera del viaje no hay marca «Now» ni botón Today', f, not f['marca_now'] and not f['boton_today'] and not f['viendo_dia_3']['reloj_en_reencuentro'], {'now': f['marca_now'], 'today': f['boton_today'], 'reloj_en_reencuentro': f['viendo_dia_3']['reloj_en_reencuentro']})
    if f['fase'] == 'antes':
        anota('TMP-03', 'la cuenta regresiva aparece una sola vez', f, len(f['cuentas_regresivas']) <= 1, f['cuentas_regresivas'])
    if f['fase'] == 'despues':
        anota('TMP-04', 'después del viaje no hay cuenta regresiva ni números negativos', f, not f['cuentas_regresivas'] and '-' not in f['sub'], {'sub': f['sub'], 'cuentas': f['cuentas_regresivas']})
        anota('TMP-12', 'después del viaje la app abre en el último día, no regresa al primero', f, f['dia_elegido'] == 18, {'elegido': f['dia_elegido']})
        anota('TMP-10', 'después del viaje el encabezado no dice que siguen de viaje', f, 'on the trip' not in f['sub'].lower(), {'sub': f['sub']})
    if f['fase'] == 'durante':
        anota('TMP-05', 'durante el viaje abre en el día de Roma, sin importar la zona del teléfono', f, f['dia_elegido'] == f['dia_esperado'], {'elegido': f['dia_elegido'], 'esperado': f['dia_esperado']})
        anota('TMP-06', 'durante el viaje, viendo OTRO día que no es hoy, no hay controles de retraso ni reloj', f, f['dia_esperado'] == 3 or (not f['viendo_dia_3']['botones_tarde'] and not f['viendo_dia_3']['marca_now'] and not f['viendo_dia_3']['reloj_en_reencuentro']), {'botones_tarde': f['viendo_dia_3']['botones_tarde'], 'now': f['viendo_dia_3']['marca_now'], 'reloj': f['viendo_dia_3']['reloj_en_reencuentro']})
    if f['fase'] == 'durante' and f['dia_esperado'] < 17:
        v = f['viendo_dia_17']; anota('TMP-09', 'durante el viaje, viendo un día FUTURO, no hay controles en vivo ni reloj', f, not vivos(v) and not v['marca_now'] and not v['reloj_en_reencuentro'], {'vivos': vivos(v), 'now': v['marca_now'], 'reloj': v['reloj_en_reencuentro']})
    if f['fase'] == 'durante':
        anota('TMP-11', 'el día en curso SÍ ofrece compartir ubicación (no se escondió de más)', f, f['compartir_ubicacion'], {'compartir': f['compartir_ubicacion'], 'reencuentros': f['bloques_reencuentro']})
    anota('TMP-07', 'sin errores de JavaScript', f, not f.get('errores_js'), f.get('errores_js'))
    anota('TMP-08', 'el clima de referencia no se presenta como pronóstico (dice «typical»)', f, (not f['clima']) or ('typical' in f['clima'].lower()) or f['fase'] == 'durante', f['clima'])
json.dump({'base': BASE, 'momentos': MOMENTOS, 'zonas': ZONAS, 'filas': filas, 'checks': checks}, open(os.path.join(SALIDA, 'resultado.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
from collections import Counter, defaultdict
print(f'{len(filas)} escenas ({len(MOMENTOS)} momentos × {len(ZONAS)} zonas), {len(checks)} comprobaciones:', dict(Counter(c["estado"] for c in checks)))
por = defaultdict(Counter)
for c in checks: por[(c['id'], c['que'])][c['estado']] += 1
for (cid, que), n in sorted(por.items()): print(f"  {cid} {que}: {dict(n)}")
print('\nEjemplos de FAIL:')
vistos = set()
for c in checks:
    if c['estado'] == 'FAIL' and c['id'] not in vistos: vistos.add(c['id']); print(f"  {c['id']} · {c['momento']} · {c['zona']}: {json.dumps(c['visto'], ensure_ascii=False)[:260]}")
print('\nLo que enseña al abrir, por momento (zona Monterrey):')
for f in filas:
    if f['zona_del_telefono'] == 'America/Monterrey' and 'sub' in f: print(f"  {f['momento']:8s} sub=«{f['sub']}» día={f['dia_elegido']} today={f['boton_today']} now={f['marca_now']} reenc={f['bloques_reencuentro']} tarde={f['botones_tarde']} gps_aviso={f['aviso_gps']} compartir={f['compartir_ubicacion']} clima=«{f['clima'][:40]}»")
