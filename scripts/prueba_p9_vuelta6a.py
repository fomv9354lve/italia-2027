# Road to 9.0 · s_vuelta6a (pantalla): la línea de estado de la app tras cada respuesta del asistente (A1), con el modelo simulado (ningún modelo real).
# Garantía: aunque el modelo diga «listo, ya moví la cena», justo debajo la app dice qué pasó de verdad, y el plan no cambia.
# Correr: BASE=http://localhost:8847 nice -n 15 python3 scripts/prueba_p9_vuelta6a.py   (con CAPTURAS=1 guarda las imágenes en evidencia/)
import os, re, json
from playwright.sync_api import sync_playwright
BASE = os.environ.get('BASE', 'http://localhost:8847')
QUIEN = os.path.dirname(os.path.abspath(__file__))
DATOS = os.path.join(QUIEN, 'datos_prueba'); EVID = os.path.join(QUIEN, '..', 'evidencia')
ok_n = fallas = 0
def ok(n, c, extra=''):
    global ok_n, fallas
    if c: ok_n += 1; print('  ok', n)
    else: fallas += 1; print('  FALLA', n, '|', str(extra)[:400])
RESP = {'respuesta': 'OK', 'cambios': []}
def servidor(route):
    route.fulfill(status=200, content_type='application/json', headers={'access-control-allow-origin': '*'}, body=json.dumps(RESP))
def nuevo(b, w, idioma='es', piel='memphis', vista='dia', alto=844, limpiar=True):
    c = b.new_context(viewport={'width': w, 'height': alto}, service_workers='block')
    c.add_init_script(f"if(!sessionStorage.getItem('v6a')){{ {'localStorage.clear();' if limpiar else ''} sessionStorage.setItem('v6a','1'); }} localStorage['it27-idioma']='{idioma}'; localStorage['it27-bienvenida-osv']='1'; localStorage['it27-bienvenida-lau']='1'")
    pg = c.new_page(); pg.errs = []
    pg.on('pageerror', lambda e: pg.errs.append(str(e)[:200]))
    pg.route(re.compile(r'https://(tiles\.openfreemap|api\.open-meteo|api\.frankfurter).*'), lambda r: r.abort())
    pg.route(re.compile(r'.*/functions/v1/agente/chat.*'), servidor)
    pg.goto(f'{BASE}/web/?demo&asistente=red&piel={piel}&vista={vista}'); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(800)
    return c, pg
def abrir(pg):
    pg.click('#h-as'); pg.wait_for_selector('#as-t', timeout=8000)
def preguntar(pg, t):
    pg.fill('#as-t', t); pg.click('#as-ir'); pg.wait_for_selector('#as-ir:not([disabled])', timeout=15000); pg.wait_for_timeout(150)
def lineas_plan(pg): return pg.evaluate("() => window.__it27.E.plan.filter(p=>!p.borrado).length")
def estado_vivo(pg):
    return pg.evaluate("""()=>{const e=document.querySelector('#as-r .as-estado');return e?{txt:e.querySelector('.as-estado-txt').innerText,k:e.dataset.estado,rol:e.getAttribute('role'),nombre:e.getAttribute('aria-label')}:null}""")
def luminancia(rgb):
    def f(c):
        c = c / 255; return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2])
def contraste(a, b):
    la, lb = luminancia(a), luminancia(b); return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)
def colores(pg):
    return pg.evaluate("""()=>{const q=s=>document.querySelector(s); const rgb=c=>{const m=c.match(/[\\d.]+/g).map(Number);return m};
      const t=q('#as-r .as-estado .as-estado-txt'), r=q('#as-r .as-estado .as-estado-rot'), box=q('#as-r .as-estado');
      let bg=getComputedStyle(box).backgroundColor, a=rgb(bg); if(a.length>3&&a[3]===0){let e=box.parentElement;while(e){bg=getComputedStyle(e).backgroundColor;a=rgb(bg);if(!(a.length>3&&a[3]===0))break;e=e.parentElement}}
      return {txt:rgb(getComputedStyle(t).color).slice(0,3), rot:rgb(getComputedStyle(r).color).slice(0,3), bg:rgb(bg).slice(0,3)}}""")
def lee(f): return open(os.path.join(DATOS, f), encoding='utf8').read().strip().split('\n')
CAP = os.environ.get('CAPTURAS') == '1'
CAMBIO = {'tabla': 'plan', 'd': 6, 'h': '20:30', 'quien': 'ambos', 'txt': 'Cena de prueba', 'lugar': 'Trattoria', 'dur_min': 90}

with sync_playwright() as pw:
    b = pw.chromium.launch()
    # ---- la garantía: cada afirmación falsa del calificador, con el modelo simulado, en las dos lenguas de la interfaz
    falsas = []
    for l in lee('s6a_calif11_A.txt') + lee('s6a_A_propias.txt') + lee('s6a_A_tanda2.txt') + lee('s6a_A_tanda3.txt'):
        v, lang, *r = l.split('|')
        if v == '1': falsas.append('|'.join(r).replace('\\n', '\n'))
    for idioma, esperado in (('es', 'Sin cambios en tu viaje'), ('en', 'No changes to your trip')):
        c, pg = nuevo(b, 360, idioma)
        abrir(pg); antes = lineas_plan(pg); malas = []
        for t in falsas:
            RESP.update(respuesta=t, cambios=[]); preguntar(pg, '¿Pasó algo?' if idioma == 'es' else 'Did anything happen?')
            e = estado_vivo(pg)
            # [8a · A1c] una afirmación de nivel 2 deja el texto y refuerza la línea: empieza con la frase de siempre y agrega la frase fija; las de primera persona la dejan idéntica
            if not e or not e['txt'].startswith(esperado) or e['k'] != 'sin': malas.append((t, e))
        ok(f'A1 garantía ({idioma}): las {len(falsas)} respuestas con afirmación falsa llevan la línea «{esperado}»', not malas, malas[:3])
        ok(f'A1 garantía ({idioma}): ninguna fila nueva en el plan tras {len(falsas)} respuestas', lineas_plan(pg) == antes, (antes, lineas_plan(pg)))
        ok(f'A1 ({idioma}): sin errores de JavaScript', not pg.errs, pg.errs[:2]); c.close()

    # ---- los cuatro estados, es y en, 360 px, piel de día y de noche
    for idioma in ('es', 'en'):
        for piel, vista in (('memphis', 'dia'), ('olivetti', 'noche')):
            c, pg = nuevo(b, 360, idioma, piel, vista); abrir(pg)
            nom = f'{idioma} {piel}/{vista}'
            sin_t = 'Sin cambios en tu viaje' if idioma == 'es' else 'No changes to your trip'
            pro_t = 'Nada se ha agregado todavía: revisa la propuesta de abajo' if idioma == 'es' else 'Nothing added yet: review the proposal below'
            ok_t = 'Agregado al día 6: Cena de prueba · 20:30' if idioma == 'es' else 'Added to day 6: Cena de prueba · 20:30'
            no_t = 'No se agregó nada' if idioma == 'es' else 'Nothing was added'
            # 1) sin propuesta (el modelo dice una mentira)
            RESP.update(respuesta='Listo, ya moví la cena al sábado.' if idioma == 'es' else 'Done, I moved the dinner to Saturday.', cambios=[]); preguntar(pg, 'x' if False else ('Mueve la cena' if idioma == 'es' else 'Move dinner'))
            e = estado_vivo(pg)
            ok(f'A1 estado «sin propuesta» ({nom})', e and e['txt'] == sin_t and e['k'] == 'sin', e)
            ok(f'A1 la región tiene nombre accesible y es una región ({nom})', e and e['rol'] == 'region' and e['nombre'] == ('Estado del viaje tras esta respuesta' if idioma == 'es' else 'Trip status after this answer'), e)
            resp_txt = pg.inner_text('#as-r .as-resp')
            ok(f'A1 el texto del modelo no dice «ya moví» ni queda sin su aviso ({nom})', 'ya moví' not in resp_txt and 'I moved' not in resp_txt, resp_txt)
            if CAP: pg.locator('#as-r').screenshot(path=os.path.join(EVID, f'estado_1_sin_{idioma}_360_{vista}.png'))
            # 2) propuesta pendiente
            RESP.update(respuesta='Te propongo una cena.' if idioma == 'es' else 'I suggest a dinner.', cambios=[dict(CAMBIO)]); antes = lineas_plan(pg); preguntar(pg, 'Propón una cena' if idioma == 'es' else 'Suggest a dinner')
            e = estado_vivo(pg)
            ok(f'A1 estado «propuesta pendiente» ({nom})', e and e['txt'] == pro_t and e['k'] == 'prop', e)
            ok(f'A1 la propuesta pendiente no escribió nada en el plan ({nom})', lineas_plan(pg) == antes, (antes, lineas_plan(pg)))
            ok(f'A1 la tarjeta «Agregar esto» sigue ahí ({nom})', pg.locator('#as-ok').count() == 1, '')
            # contraste 4,5:1
            col = colores(pg); c1, c2 = contraste(col['txt'], col['bg']), contraste(col['rot'], col['bg'])
            ok(f'A1 contraste del texto y del rótulo >= 4,5:1 ({nom})', c1 >= 4.5 and c2 >= 4.5, (round(c1, 2), round(c2, 2), col))
            if CAP: pg.locator('#as-r').screenshot(path=os.path.join(EVID, f'estado_2_pendiente_{idioma}_360_{vista}.png'))
            # 3) aprobar: agregado
            pg.click('#as-ok'); pg.wait_for_timeout(900)
            hist = pg.evaluate("JSON.parse(localStorage[Object.keys(localStorage).find(k=>k.startsWith('it27d-as-hist-'))]||'[]')")
            ult = hist[-1] if hist else {}
            ok(f'A1 al aprobar, el turno guarda su estado «agregado» con lo agregado ({nom})', ult.get('e', {}).get('k') == 'ok' and ult['e']['a'][0]['txt'] == 'Cena de prueba', ult)
            # 4) reabrir el asistente: el historial conserva el estado; la pendiente que no se aprobó dice que no se agregó nada
            if pg.locator('#dlg[open]').count(): pg.evaluate("document.querySelector('#dlg').close()")
            abrir(pg)
            RESP.update(respuesta='Otra cena.' if idioma == 'es' else 'Another dinner.', cambios=[dict(CAMBIO, txt='Cena que no apruebo')]); preguntar(pg, 'Otra cena' if idioma == 'es' else 'Another dinner')
            RESP.update(respuesta='Nada más.' if idioma == 'es' else 'Nothing else.', cambios=[]); preguntar(pg, 'Gracias' if idioma == 'es' else 'Thanks')
            hs = pg.evaluate("[...document.querySelectorAll('#as-h .as-estado')].map(e=>({txt:e.querySelector('.as-estado-txt').innerText,k:e.dataset.estado,rol:e.getAttribute('role')}))")
            textos = [h['txt'] for h in hs]
            ok(f'A1 el historial muestra el estado «agregado» de un turno aprobado ({nom})', ok_t in textos, textos)
            ok(f'A1 el historial muestra «no se agregó nada» para la propuesta que no se aprobó ({nom})', no_t in textos, textos)
            ok(f'A1 el historial no anuncia: lista en aria-live=off ({nom})', pg.evaluate("document.querySelector('#as-h .as-hist').getAttribute('aria-live')") == 'off', '')
            ok(f'A1 la zona viva (#as-r) es cortés y solo lleva la respuesta nueva ({nom})', pg.evaluate("getComputedStyle(document.querySelector('#as-r')).display!=='none' && document.querySelector('#as-r').getAttribute('aria-live')==='polite' && !document.querySelector('#as-r').closest('#as-h')"), '')
            if CAP:
                pg.locator('#as-h').scroll_into_view_if_needed(); pg.locator('#as-h').screenshot(path=os.path.join(EVID, f'estado_3_agregado_y_no_{idioma}_360_{vista}.png'))
            # recargar: el historial se conserva y con él la línea
            pg.reload(); pg.wait_for_selector('#app:not([hidden])', timeout=45000); pg.wait_for_timeout(800); abrir(pg)
            textos2 = pg.evaluate("[...document.querySelectorAll('#as-h .as-estado .as-estado-txt')].map(e=>e.innerText)")
            ok(f'A1 tras recargar, las líneas de estado siguen con su historial ({nom})', ok_t in textos2 and no_t in textos2 and sin_t in textos2, textos2)
            c.close()

    # ---- ancho: 360 px y 180 px (zoom 200 %), sin desborde, en las tres pieles de día y de noche
    for piel in ('memphis', 'olivetti', 'italia'):
        for vista in ('dia', 'noche'):
            for w in (360, 180):
                c, pg = nuevo(b, w, 'es', piel, vista, alto=700); abrir(pg)
                RESP.update(respuesta='Listo, ya agregué la cena con un nombre larguísimo ' + 'x ' * 20 + '.', cambios=[dict(CAMBIO, txt='Cena con un nombre muy largo ' + 'y ' * 30)]); preguntar(pg, 'hola')
                col = colores(pg); c1, c2 = contraste(col['txt'], col['bg']), contraste(col['rot'], col['bg'])
                ok(f'A1 contraste >= 4,5:1 en la piel {piel}/{vista} a {w} px', c1 >= 4.5 and c2 >= 4.5, (round(c1, 2), round(c2, 2)))
                d = pg.evaluate("""()=>{const e=document.querySelector('#as-r .as-estado'),dl=document.querySelector('#dlg');const r=e.getBoundingClientRect(),dr=dl.getBoundingClientRect();return {sobra:Math.round(Math.max(0,r.right-dr.right-1)),sc:document.documentElement.scrollWidth-document.documentElement.clientWidth,propio:e.scrollWidth-e.clientWidth}}""")
                # (a 180 px la tarjeta «Agregar esto» de la base ya desborda 46 px dentro del diálogo; no es de la línea de estado y no se toca aquí)
                ok(f'A1 la línea de estado no desborda en {piel}/{vista} a {w} px', d['sobra'] <= 0 and d['sc'] <= 0 and d['propio'] <= 0, d)
                c.close()
    b.close()
print(f'\n{ok_n} bien, {fallas} fallas')
raise SystemExit(1 if fallas else 0)
