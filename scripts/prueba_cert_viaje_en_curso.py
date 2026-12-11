# Certificación ola 3 · VIAJE EN CURSO (reloj simulado + zona horaria del navegador), modo demo (viaje ficticio del 3 al 18 de mayo de 2032).
# Criterio del dueño: durante el viaje manda la fecha y la hora de ITALIA. Si la app usa la zona del navegador y da otro día, es un hallazgo.
# Cada instante se abre con el navegador en Europe/Rome y en America/Monterrey; se compara contra lo esperado en Roma Y entre las dos zonas.
# Además: retrasar la llegada de un traslado y ver que los avisos de choque se recalculan; el día de cambio de ciudad pone el traslado antes
# de las actividades de la ciudad nueva.
# No arregla nada. Correr solo: nice -n 15 python3 scripts/prueba_cert_viaje_en_curso.py "$PWD"   (BASE=http://localhost:8775)
import os, re, sys, time
from datetime import datetime, timezone
from zoneinfo import ZoneInfo
from playwright.sync_api import sync_playwright
RAIZ = sys.argv[1] if len(sys.argv) > 1 else os.getcwd()
BASE = os.environ.get('BASE', 'http://localhost:8775')
EVID = os.path.join(RAIZ, 'evidencia_cert'); os.makedirs(EVID, exist_ok=True)
ok = fallas = 0; HALLAZGOS = []
def chk(n, c, extra=''):
    global ok, fallas
    if c: ok += 1; print('  ✓', n)
    else: fallas += 1; HALLAZGOS.append(n); print('  ✗', n, '|', str(extra)[:320])
INIT = "localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'; localStorage['it27-idioma']='en';"
ROMA = ZoneInfo('Europe/Rome')
def roma_de(iso):
    t = datetime.fromisoformat(iso.replace('Z', '+00:00')).astimezone(ROMA); return t
# (id, instante UTC, descripción)
INSTANTES = [
    ('R-0030-8a9', '2032-05-08T22:30:00Z', 'Roma 00:30 del 9 (en Monterrey sigue siendo el 8)'),
    ('R-2330-8', '2032-05-08T21:30:00Z', 'Roma 23:30 del 8'),
    ('R-0030-5a6', '2032-05-05T22:30:00Z', 'Roma 00:30 del 6 (día con actividades)'),
    ('R-2330-5', '2032-05-05T21:30:00Z', 'Roma 23:30 del 5 (día con actividades)'),
    ('R-1230-6', '2032-05-06T10:30:00Z', 'Roma 12:30 del 6, mediodía (control: no debería diferir)'),
    ('R-0030-ini', '2032-05-02T22:30:00Z', 'Roma 00:30 del 3: primer día del viaje (en Monterrey aún es el 2)'),
    ('R-2330-fin', '2032-05-18T21:30:00Z', 'Roma 23:30 del 18: último día'),
    ('R-0030-post', '2032-05-18T22:30:00Z', 'Roma 00:30 del 19: ya terminó el viaje'),
    ('M-2330-8', '2032-05-09T05:30:00Z', 'Monterrey 23:30 del 8 (= Roma 07:30 del 9)'),
]
ZONAS = ['Europe/Rome', 'America/Monterrey']
LEER = r"""() => {
  const vis = e => { if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !e.hidden; };
  return {
    sub: document.querySelector('#sub')?.textContent.trim() || '',
    abierto: +document.querySelector('#dias .on')?.dataset.d || null,
    hoy_visible: vis(document.querySelector('#hoy')),
    ahora: [...document.querySelectorAll('.hj-ahora')].map(e => e.textContent.trim().replace(/\s+/g, ' ')),
    compromiso: (document.querySelector('#compromiso')?.innerText || '').trim().replace(/\s+/g, ' ').slice(0, 220),
    gps_hoy: !!document.querySelector('#gps'),
  };
}"""
def abrir(b, zona, instante, tab_inicial=None):
    c = b.new_context(timezone_id=zona, viewport={'width': 390, 'height': 844}, locale='en-US', service_workers='block', has_touch=True, is_mobile=True)
    c.add_init_script(INIT); pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
    pg.clock.set_fixed_time(instante)
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.goto(f'{BASE}/web/?demo&asistente'); pg.wait_for_selector('#app:not([hidden])', timeout=30000); pg.wait_for_timeout(1200)
    return c, pg, errs
def valor_form(pg, tab, boton, campo):
    pg.click(f'#tabs [data-t="{tab}"]'); pg.wait_for_timeout(400); pg.click(boton); pg.wait_for_timeout(500)
    v = pg.evaluate("n => { const e = document.querySelector('#dlg-f').elements[n]; return e ? e.value : null; }", campo)
    pg.keyboard.press('Escape'); pg.wait_for_timeout(300); return v

with sync_playwright() as p:
    b = p.chromium.launch(); EST = {}
    for (iid, inst, desc) in INSTANTES:
        r = roma_de(inst); dia_roma = r.day if (r.year, r.month) == (2032, 5) else None
        en_viaje = dia_roma is not None and 3 <= dia_roma <= 18
        esperado_dia = dia_roma if en_viaje else (18 if dia_roma and dia_roma > 18 and dia_roma <= 18 + 14 else 3)
        print(f'\n{iid} · {desc} · Roma {r:%Y-%m-%d %H:%M} · en viaje: {en_viaje}')
        for zona in ZONAS:
            c, pg, errs = abrir(b, zona, inst)
            s = LEER and pg.evaluate(LEER); EST[(iid, zona)] = s
            local = datetime.fromisoformat(inst.replace('Z', '+00:00')).astimezone(ZoneInfo(zona))
            print(f'  [{zona} · reloj del teléfono {local:%d %H:%M}] {s}')
            chk(f'{iid} {zona}: abre el día {esperado_dia} (fecha de Italia)', s['abierto'] == esperado_dia, s)
            if en_viaje:
                chk(f'{iid} {zona}: la cuenta dice «on the trip» (durante el viaje no hay cuenta regresiva)', 'TRIP' in s['sub'].upper() and 'GO' not in s['sub'].upper(), s['sub'])
                chk(f'{iid} {zona}: no ofrece «Today» (ya está en el día de hoy de Italia)', not s['hoy_visible'], s)
                hay_hilo = pg.evaluate("document.querySelectorAll('#dia .hj-nombre').length") > 0
                if hay_hilo:
                    esp = f'{r.hour:02d}:{r.minute:02d}'
                    chk(f'{iid} {zona}: la marca «Now» dice la hora de Roma {esp}', any(esp in a for a in s['ahora']), s['ahora'])
                chk(f'{iid} {zona}: ofrece compartir ubicación solo si el día abierto es hoy (Italia)', s['gps_hoy'] is True, s)
                # fecha por omisión de un pago nuevo: la de Italia
                try:
                    f = valor_form(pg, 'gastos', '#n-pago', 'fecha'); esp = f'{r:%Y-%m-%d}'
                    chk(f'{iid} {zona}: el pago nuevo propone la fecha de Italia {esp}', f == esp, f'propone {f}')
                    t = valor_form(pg, 'falta', '#n-tarea-p', 'fecha')
                    chk(f'{iid} {zona}: la tarea nueva no inventa fecha o usa la de Italia', t in ('', None, esp), f'propone {t}')
                except Exception as e: chk(f'{iid} {zona}: abrir los formularios de pago y tarea', False, str(e)[:160])
            else:
                chk(f'{iid} {zona}: fuera del viaje no hay marca «Now» ni ubicación', not s['ahora'] and not s['gps_hoy'], s)
                if dia_roma == 19: chk(f'{iid} {zona}: dice «trip complete»', 'COMPLETE' in s['sub'].upper() or 'TRIP' in s['sub'].upper(), s['sub'])
            chk(f'{iid} {zona}: sin errores de JavaScript', not errs, errs[:2])
            if iid in ('R-0030-8a9', 'R-0030-5a6'): pg.screenshot(path=f'{EVID}/viaje_{iid}_{zona.split("/")[1]}.png')
            c.close()
        a, bb = EST[(iid, 'Europe/Rome')], EST[(iid, 'America/Monterrey')]
        chk(f'{iid} equivalencia: la app se ve IGUAL con el navegador en Roma y en Monterrey (día, «Today», «Now», «Lo que sigue», cuenta)', a == bb, {'roma': a, 'monterrey': bb})

    # ───────── retrasar un traslado: los choques del día se recalculan ─────────
    # Dos escenarios: (P) antes del viaje, donde el día muestra «N avisos más»; (V) durante el viaje (reloj en Roma), donde el día abre con
    # «Lo que sigue» y los avisos del día solo viven en la pestaña «Pendientes».
    def pon_actividad(pg, h, txt, dur=None):
        pg.click('#nuevo-item'); pg.fill('#dlg-f input[name=h]', h); pg.fill('#dlg-f input[name=txt]', txt)
        if dur: pg.fill('#dlg-f input[name=dur_min]', str(dur))
        pg.click('#dlg-f button.prim[value=si]'); pg.wait_for_timeout(700)
    def llegada(pg, llega, sale=None):
        pg.click('#tabs [data-t="mas"]'); pg.wait_for_timeout(400)
        if not pg.evaluate("!!document.querySelector('#t-mas [data-tras]')"): pg.click('#t-mas [data-sub="transport"]'); pg.wait_for_timeout(400)  # v47: los traslados viven en Viaje > Transport
        pg.click('#t-mas [data-tras]'); pg.wait_for_timeout(500)
        if sale: pg.fill('#dlg-f input[name=sale]', sale)
        pg.fill('#dlg-f input[name=llega]', llega); pg.click('#dlg-f button.prim[value=si]'); pg.wait_for_timeout(700)
    def choque_en_dia(pg):
        # el día solo enseña el primer aviso y «N más» (la lista completa vive en Pendientes); se mide cuántos avisos cuenta el día
        pg.click('#tabs [data-t="dia"]'); pg.wait_for_timeout(400); pg.click('#dias [data-d="7"]'); pg.wait_for_timeout(400)
        # durante el viaje el bloque de avisos va DEBAJO del plan (dentro de #dia); antes del viaje, arriba (#cab-dia)
        t = pg.inner_text('#cab-dia') + '\n' + pg.inner_text('#dia'); hay = pg.evaluate("!!document.querySelector('#cab-dia .avisos, #dia .avisos')")
        # integrador (cuarta calificación de Day, D-N1): en la fila compacta el contador se lee «N more», sin «alerts»; el conteo es el mismo
        m = re.search(r'(\d+) more\b(?: alerts?)?', t)
        return ((int(m.group(1)) + 1) if m else (1 if hay else 0)), t
    def choque_en_pendientes(pg):
        pg.click('#tabs [data-t="falta"]'); pg.wait_for_timeout(500); t = pg.inner_text('#t-falta')
        return bool(re.search(r'Rome → Florence \([^)]*\) and Cert comida Florencia[^.\n]*overlap', t)), t
    for esc, hora_ahora in (('P antes del viaje (reloj de hoy)', None), ('V durante el viaje (7 de mayo, 09:00 Roma)', '2032-05-07T07:00:00Z')):
        print(f'\nTRASLADO {esc}')
        tag = esc[0]
        if hora_ahora: c, pg, errs = abrir(b, 'Europe/Rome', hora_ahora)
        else:
            c = b.new_context(timezone_id='Europe/Rome', viewport={'width': 390, 'height': 844}, locale='en-US', service_workers='block'); c.add_init_script(INIT); pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160]))
            pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
            pg.goto(f'{BASE}/web/?demo&asistente'); pg.wait_for_selector('#app:not([hidden])', timeout=30000); pg.wait_for_timeout(1200)
        pg.click('#dias [data-d="7"]'); pg.wait_for_timeout(400)
        pon_actividad(pg, '12:00', 'Cert comida Florencia', 60)
        llegada(pg, '11:30'); n_dia1, t_dia = choque_en_dia(pg); en_pend, t_pend = choque_en_pendientes(pg)
        chk(f'{tag}-T1 llegada 11:30 y comida 12:00: ningún aviso de choque en Pendientes', not en_pend, t_pend[-500:])
        llegada(pg, '12:40'); n_dia2, t_dia = choque_en_dia(pg); en_pend, t_pend = choque_en_pendientes(pg)
        chk(f'{tag}-T2 llegada retrasada a 12:40: el aviso de choque aparece en Pendientes (recalculado)', en_pend, t_pend[-700:])
        chk(f'{tag}-T2 llegada retrasada a 12:40: la vista del día cuenta un aviso más ({n_dia1} → {n_dia2})', n_dia2 > n_dia1, t_dia[:500])
        if en_pend: pg.screenshot(path=f'{EVID}/viaje_traslado_choque_{tag}.png')
        llegada(pg, '11:45'); n_dia3, t_dia = choque_en_dia(pg); en_pend, t_pend = choque_en_pendientes(pg)
        chk(f'{tag}-T3 llegada adelantada a 11:45: el aviso desaparece en Pendientes y el día vuelve a {n_dia1}', not en_pend and n_dia3 == n_dia1, (n_dia3, en_pend))
        llegada(pg, '12:40'); llegada(pg, '14:30', sale='13:00')  # el traslado pasa a la tarde
        n_dia4, _ = choque_en_dia(pg); en_pend, t_pend = choque_en_pendientes(pg)
        chk(f'{tag}-T4 mover el traslado a 13:00-14:30 (la comida ya terminó 13:00): sin choque', not en_pend, t_pend[-400:])
        llegada(pg, '12:40', sale='10:00')
        print(f'{tag} ORDEN · traslado antes de las actividades de la ciudad nueva')
        pg.click('#tabs [data-t="dia"]'); pg.wait_for_timeout(300); pg.click('#dias [data-d="7"]'); pg.wait_for_timeout(300)
        pon_actividad(pg, '14:00', 'Cert tarde Florencia')
        # l_logistica S04.3: el bloque «Día de cambio» también dice «Rome to Florence»; el orden se mide sin él
        pos = pg.evaluate("""() => { const cl = document.querySelector('#dia').cloneNode(true); cl.querySelectorAll('.cadena-cambio').forEach(x => x.remove()); document.body.append(cl); const h = cl.innerText; cl.remove(); const i = h.search(/Rome to Florence|Rome → Florence/i), j = h.indexOf('Cert comida Florencia'), k = h.indexOf('Cert tarde Florencia'); return { traslado: i, comida: j, tarde: k }; }""")
        print('  posiciones en el texto de la lista del día:', pos)
        chk(f'{tag}-O1 en la lista del día el traslado de las 10:00 sale ANTES de la comida de las 12:00', 0 <= pos['traslado'] < pos['comida'], pos)
        chk(f'{tag}-O2 el traslado sale antes de la actividad de las 14:00', 0 <= pos['traslado'] < pos['tarde'], pos)
        arriba = pg.inner_text('#cab-dia')
        if tag == 'V': chk('V-O3 a las 09:00 la tarjeta «Lo que sigue» (arriba) ya muestra el traslado de las 10:00', bool(re.search(r'Rome → Florence', arriba)), arriba[:300])
        pg.screenshot(path=f'{EVID}/viaje_dia_cambio_ciudad_{tag}.png', full_page=True)
        chk(f'{tag} sin errores de JavaScript', not errs, errs[:3]); c.close()
    b.close()
print(f'\n{ok} pasan, {fallas} fallan de {ok + fallas}')
for h in HALLAZGOS: print('  HALLAZGO:', h)
sys.exit(1 if fallas else 0)
