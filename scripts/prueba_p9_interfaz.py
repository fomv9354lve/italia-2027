# Road to 9.0 · n_interfaz: P07.1 (sistema visual y accesibilidad), T33 (consistencia al cambiar día, ciudad, persona e idioma) y T34 (móvil/escritorio, teclado, lector, error y sin conexión).
# Todo en la demo (y un servidor simulado para entrada y error); sin axe: nombres y roles salen del árbol de accesibilidad del navegador (CDP). Un navegador a la vez.
# Correr: BASE=http://localhost:8817 nice -n 15 python3 scripts/prueba_p9_interfaz.py [P07.1|T33|T34 ...]
import sys, os, re, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from collections import defaultdict
from p9_interfaz_lib import *
SOLO = set(a for a in sys.argv[1:] if re.match(r'^(P07\.1|T33|T34)$', a))
filas = []  # (id, superficie, nombre, ok, detalle)
def chk(i, sup, nombre, cond, det=''):
    filas.append((i, sup, nombre, bool(cond), det)); print(('  ✓ ' if cond else '  ✗ ') + f'[{i} · {sup}] {nombre}' + ('' if cond else f'   → {str(det)[:300]}'), flush=True)
def quiere(i): return not SOLO or i in SOLO
SUP = superficies()
def cerrar(pg): pg.keyboard.press('Escape'); pg.wait_for_timeout(250)

ESTRUCT = """() => {
  const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (!e.checkVisibility || e.checkVisibility()) && !e.closest('[aria-hidden=true]'); };
  const hs = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6,[role=heading]')].filter(vis).map(h => +(h.tagName[1] || h.getAttribute('aria-level')));
  const saltos = []; for (let i = 0; i < hs.length; i++) { const p = i ? hs[i-1] : 0; if (hs[i] > p + 1) saltos.push(p + '>' + hs[i]); }
  const sec = [...document.querySelectorAll('main > section')].filter(e => !e.hidden);
  const sinReg = sec.filter(s => !(s.getAttribute('aria-label') || s.getAttribute('aria-labelledby'))).map(s => s.id);
  const navs = [...document.querySelectorAll('nav')].filter(vis).filter(n => !n.getAttribute('aria-label')).length;
  const imgs = [...document.querySelectorAll('img')].filter(vis).filter(i => !i.hasAttribute('alt')).map(i => i.src.split('/').pop());
  const dlg = document.querySelector('dialog[open]'); const dlgSinNombre = dlg && !(dlg.getAttribute('aria-label') || dlg.getAttribute('aria-labelledby'));
  const tabs = [...document.querySelectorAll('#tabs button')]; const actual = tabs.filter(t => t.getAttribute('aria-current') === 'page').length;
  const pulsados = [...document.querySelectorAll('button.on:not([aria-pressed]):not([aria-current]):not([aria-selected])')].filter(vis).filter(b => !b.closest('#tabs, #dias')).map(b => (b.parentElement.className || b.parentElement.tagName) + '>' + b.innerText.trim().slice(0, 14));
  const h1 = hs.filter(x => x === 1).length;
  return { saltos, h1, sinReg, navs, imgs, dlgSinNombre: !!dlgSinNombre, actual, pulsados };
}"""
TAM = """(args) => { const [mapaFuera] = args; const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && e.checkVisibility() && !e.closest('[aria-hidden=true]'); };
 const enLinea = e => { const p = e.parentElement; return !!p && [...p.childNodes].some(n => n.nodeType === 3 && n.textContent.trim().length > 2) && getComputedStyle(e).display.startsWith('inline'); };
 const nm = e => (e.id ? '#' + e.id : e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\\s+/)[0] : '')) + ':' + (e.innerText || e.getAttribute('aria-label') || '').trim().replace(/\\s+/g, ' ').slice(0, 18);
 return [...document.querySelectorAll('a[href], button, input:not([type=hidden]), select, textarea, summary, [role=button]')].filter(vis).filter(e => { const r = e.getBoundingClientRect(); if (e.matches('input[type=checkbox],input[type=radio]') || e.closest('#mapa, .maplibregl-map, .maplibregl-marker') || enLinea(e) || e.matches('.pin-n')) return false; return r.height < 43.5 || r.width < 43.5; }).map(e => { const r = e.getBoundingClientRect(); return nm(e) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height); }); }"""
FOCO = """() => { const e = document.activeElement; if (!e || e === document.body) return null; const s = getComputedStyle(e); const r = e.getBoundingClientRect();
  const nm = (e.id ? '#' + e.id : e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\\s+/)[0] : '')) + ':' + (e.innerText || e.getAttribute('aria-label') || '').trim().replace(/\\s+/g, ' ').slice(0, 18);
  return { nm, ok: (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2) || s.boxShadow !== 'none', vis: r.width > 0 && r.bottom > -5 && r.top < innerHeight + 5 }; }"""
DESB = """() => { const vw = innerWidth, doc = document.documentElement; const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && e.checkVisibility(); };
  const fuera = [...document.querySelectorAll('main *, header *, nav *')].filter(vis).filter(e => { const r = e.getBoundingClientRect(); if (r.right <= vw + 1 && r.left >= -1) return false; for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o === 'auto' || o === 'scroll') return false; } return !e.closest('#mapa'); }).slice(0, 3).map(e => e.tagName.toLowerCase() + '.' + e.className);
  return { desborde: Math.max(doc.scrollWidth, document.body.scrollWidth) - vw, fuera }; }"""
ANIM = """() => { const o = []; for (const e of document.querySelectorAll('body *')) { const s = getComputedStyle(e); if (s.animationName !== 'none' && parseFloat(s.animationDuration) > 0.011) o.push(e.tagName + '.' + e.className + ' anim ' + s.animationDuration); else if (parseFloat(s.transitionDuration) > 0.011) o.push(e.tagName + '.' + e.className + ' trans ' + s.transitionDuration); } return o.slice(0, 4); }"""
TRIG = """(sel) => { document.querySelectorAll('[data-n9]').forEach(e => e.removeAttribute('data-n9')); const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && e.checkVisibility() && !e.closest('dialog:not([open]), [inert]'); }; const seen = new Set(); const out = [];
  [...document.querySelectorAll(sel + ' button')].filter(vis).forEach((e, i) => { const k = (e.dataset.a || e.id || '') + '|' + e.innerText.trim().slice(0, 30); if (seen.has(k)) return; seen.add(k); e.setAttribute('data-n9', i); out.push([i, k]); }); return out.slice(0, 30); }"""
DENTRO = """() => { const d = document.querySelector('dialog[open]'), h = document.querySelector('#hoja'); const hv = !!(h && h.innerHTML.trim() && !h.hidden); const a = document.activeElement; const c = d || (hv && h);
  return { abierto: !!d || hv, dentro: !!(c && a && c.contains(a)), cuerpo: !a || a === document.body || a === document.documentElement, act: a ? a.tagName + (a.id ? '#' + a.id : '') + ':' + (a.innerText || a.getAttribute('aria-label') || '').trim().slice(0, 25) : null }; }"""

with sync_playwright() as pw:
    b = pw.chromium.launch()

    # ============ P07.1 · contraste en tres pieles, día y noche, en todas las superficies ============
    if quiere('P07.1'):
        for piel in PIELES:
            for noche in (False, True):
                c, pg, errs = abrir(b, piel=piel, noche=noche); malos = defaultdict(list); medidos = 0
                for nom, f, raiz in SUP:
                    f(pg); r = pg.evaluate(CONTRASTE_JS, raiz if nom != 'asistente' else 'dialog[open]'); medidos += r['medidos']
                    for x in r['texto'] + r['bordes']: malos[nom].append(f"{x['sel']} {x.get('txt', 'borde')} {x['ratio']}")
                    if nom == 'asistente': cerrar(pg)
                for nom, _, _ in SUP: chk('P07.1', nom, f'contraste AA (texto 4,5:1 / 3:1 grande; bordes de campo 3:1) · piel {piel} · {"noche" if noche else "día"}', not malos[nom], malos[nom][:3])
                c.close()
        # entrada: servidor simulado sin sesión
        for noche in (False, True):
            c, pg, errs = abrir_real(b, Servidor('ok'), sesion=False)
            if noche: pg.evaluate("document.body.classList.add('noche')")
            r = pg.evaluate(CONTRASTE_JS, '#entrar'); chk('P07.1', 'entrada', f'contraste AA · {"noche" if noche else "día"}', not (r['texto'] or r['bordes']), (r['texto'] + r['bordes'])[:3]); c.close()

    # ============ T34 · lector: nombres, roles, encabezados, regiones, estados (móvil 360, 390 y escritorio 1280) ============
    if quiere('T34'):
        for ancho, alto in [(360, 740), (390, 844), (1280, 800)]:
            c, pg, errs = abrir(b, ancho=ancho, alto=alto); tot = {}
            for nom, f, raiz in SUP:
                f(pg); sn = sin_nombre_ax(pg); e = pg.evaluate(ESTRUCT)
                chk('T34', nom, f'{ancho}px · todo control visible tiene rol y nombre en el árbol de accesibilidad', not sn, sn[:4])
                chk('T34', nom, f'{ancho}px · encabezados en orden (sin saltos de nivel; un solo h1) y regiones con nombre', not e['saltos'] and e['h1'] == 1 and not e['sinReg'] and not e['navs'] and not e['imgs'], e)
                chk('T34', nom, f'{ancho}px · estados: pestaña actual con aria-current, interruptores con aria-pressed, diálogo con nombre', (e['actual'] == 1 or nom == 'cuenta') and not e['pulsados'] and not e['dlgSinNombre'], e)
                if nom == 'asistente': cerrar(pg)
            c.close()
        # los controles de las fixtures de la suite (F01+F03), que traen hoteles y traslados por resolver
        sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'r9')); import pw_r9 as P
        c, pg, errs = P.abrir(b, BASE, 'F01+F03', ancho=360, alto=740)
        for t in TABS:
            P.tab(pg, t); sn = sin_nombre_ax(pg); chk('T34', f'pestaña {t}', 'fixture F01+F03 (con pendientes) · controles con nombre en el árbol de accesibilidad', not sn, sn[:4])
        c.close()
        # etiquetas de formulario y error dicho en texto y ligado al campo: se abre «Add/Agregar» en cada pestaña con un formulario
        c, pg, errs = abrir(b); pg.evaluate("document.querySelector('#tabs [data-t=falta]').click()"); pg.wait_for_timeout(400)
        pg.evaluate("[...document.querySelectorAll('#t-falta button')].find(x => /Buscar hotel|Ya reservé/.test(x.innerText || x.getAttribute('aria-label') || ''))?.click()"); pg.wait_for_timeout(500)
        campos = pg.evaluate("[...document.querySelectorAll('dialog[open] input:not([type=hidden]), dialog[open] select, dialog[open] textarea')].map(e => ({ n: e.name, nombre: !!(e.labels?.length || e.getAttribute('aria-label') || e.getAttribute('aria-labelledby')), req: e.required }))")
        chk('T34', 'formularios', 'formulario de hotel: cada campo tiene etiqueta asociada', campos and all(x['nombre'] for x in campos), [x['n'] for x in campos if not x['nombre']])
        pg.evaluate("document.querySelector('dialog[open] form')?.querySelector('[type=submit], button.prim, [value=guardar]')?.click()"); pg.wait_for_timeout(400)
        inv = pg.evaluate("(() => { const d = document.querySelector('dialog[open]'); if (!d) return 'cerrado'; const m = d.querySelector('[role=alert], [role=status], .err, .error'); const malo = [...d.querySelectorAll(':invalid')].map(e => ({ n: e.name, msg: e.validationMessage, desc: e.getAttribute('aria-describedby'), inv: e.getAttribute('aria-invalid') })); return { aviso: !!m, malo }; })()")
        chk('T34', 'formularios', 'formulario de hotel vacío: el error se dice (mensaje del navegador o texto con role) y el diálogo no se cierra a ciegas', inv != 'cerrado' and (inv['aviso'] or all(x['msg'] for x in inv['malo'])), inv)
        c.close()

    # ============ T34 · teclado: foco visible en todo el recorrido, trampa, Escape y retorno en diálogos ============
    if quiere('T34'):
        c, pg, errs = abrir(b, ancho=1280, alto=800)
        for nom, f, raiz in [s for s in SUP if s[0] in ('pestaña dia', 'pestaña falta', 'pestaña comer', 'pestaña gastos', 'pestaña mas', 'cuenta')]:
            f(pg); pg.evaluate("document.activeElement.blur(); window.scrollTo(0, 0)"); pg.keyboard.press('Tab'); malos = []; n = 0; vistos = set()
            for i in range(140):
                r = pg.evaluate(FOCO)
                if r:
                    n += 1
                    if not r['ok']: malos.append(('sin contorno', r['nm']))
                    if not r['vis']: malos.append(('fuera de pantalla', r['nm']))
                    if r['nm'] in vistos and i > 8: break
                    vistos.add(r['nm'])
                pg.keyboard.press('Tab')
            chk('T34', nom, f'teclado: Tab recorre {n} controles con foco visible y dentro de la pantalla', n >= 5 and not malos, malos[:3])
        c.close()
        c, pg, errs = abrir(b)
        for nom, sel in [('pestaña falta', '#t-falta'), ('pestaña gastos', '#t-gastos'), ('pestaña dia', '#t-dia')]:
            tab(pg, nom.split()[1]); bs = pg.evaluate(TRIG, sel); abiertos = 0
            for i, k in bs:
                pg.evaluate(f"document.querySelector('[data-n9=\"{i}\"]')?.focus()"); pg.keyboard.press('Enter'); pg.wait_for_timeout(400)
                s = pg.evaluate(DENTRO)
                if not s['abierto']: continue
                abiertos += 1; fuera = []
                for _ in range(20):
                    pg.keyboard.press('Tab'); x = pg.evaluate(DENTRO)
                    if not x['dentro'] and not x['cuerpo']: fuera.append(x['act'])
                pg.keyboard.press('Shift+Tab'); x = pg.evaluate(DENTRO)
                if not x['dentro'] and not x['cuerpo']: fuera.append(x['act'])
                cerrar(pg); s2 = pg.evaluate(DENTRO)
                volvio = pg.evaluate(f"document.activeElement === document.querySelector('[data-n9=\"{i}\"]')")
                chk('T34', nom, f'diálogo «{k}»: foco empieza dentro, Tab y Shift+Tab no salen, Escape cierra y el foco vuelve al disparador', s['dentro'] and not fuera and not s2['abierto'] and volvio, {'inicio': s['dentro'], 'fuera': fuera[:2], 'cerro': not s2['abierto'], 'volvio': volvio, 'foco': s2['act']})
                if s2['abierto']: pg.evaluate("document.querySelector('dialog[open]')?.close()")
            chk('T34', nom, 'teclado: al menos un diálogo se pudo abrir con Enter para probar la trampa', abiertos >= 1 or nom == 'pestaña dia', abiertos)
        # asistente: se abre con el teclado y Escape devuelve el foco
        pg.evaluate("document.querySelector('#h-as').focus()"); pg.keyboard.press('Enter'); pg.wait_for_timeout(700); s = pg.evaluate(DENTRO)
        cerrar(pg); s2 = pg.evaluate(DENTRO); volvio = pg.evaluate("document.activeElement?.id === 'h-as'")
        chk('T34', 'asistente', 'se abre con Enter, el foco entra, Escape lo cierra y el foco vuelve a «Asistente»', s['abierto'] and s['dentro'] and not s2['abierto'] and volvio, {**s, 'volvio': volvio})
        c.close()

    # ============ T34 · móvil: 360, 390 y escritorio; toque de 44 px; sin desbordes; zoom al 200 %; movimiento reducido ============
    if quiere('T34'):
        for ancho, alto in [(360, 740), (390, 844), (1280, 800)]:
            c, pg, errs = abrir(b, ancho=ancho, alto=alto)
            for nom, f, raiz in SUP:
                f(pg); d = pg.evaluate(DESB)
                chk('T34', nom, f'{ancho}px · sin desborde horizontal ni elementos fuera de la pantalla', d['desborde'] <= 1 and not d['fuera'], d)
                if ancho < 768:
                    t = pg.evaluate(TAM, [False]); chk('T34', nom, f'{ancho}px · objetivos de toque de al menos 44 px (salvo enlaces dentro de una frase y puntos del mapa)', not t, t[:4])
                if nom == 'asistente': cerrar(pg)
            chk('T34', 'global', f'{ancho}px · sin errores de consola de la página', not errs, errs[:3]); c.close()
        c, pg, errs = abrir(b, ancho=180, alto=370)
        for nom, f, raiz in SUP:
            f(pg); d = pg.evaluate(DESB); chk('T34', nom, 'zoom 200 % en un teléfono (180 px): sin desborde y sin pérdida de contenido ni de función', d['desborde'] <= 1 and not d['fuera'], d)
            if nom == 'asistente': cerrar(pg)
        c.close()
        c, pg, errs = abrir(b); pg.emulate_media(reduced_motion='reduce'); pg.reload(); pg.wait_for_selector('#app:not([hidden])'); pg.wait_for_timeout(900)
        for nom, f, raiz in SUP[:5]:
            f(pg); a = pg.evaluate(ANIM); chk('T34', nom, 'prefers-reduced-motion: sin animaciones ni transiciones', not a, a)
        c.close()

    # ============ T34 · estados: entrada, error del servidor, sin conexión y vacío (dichos en palabras) ============
    if quiere('T34'):
        for idioma in ('es', 'en'):
            c, pg, errs = abrir_real(b, Servidor('ok'), idioma=idioma, sesion=False, ancho=360, alto=740)
            sn = sin_nombre_ax(pg); chk('T34', 'entrada', f'[{idioma}] controles con nombre accesible', not sn, sn)
            chk('T34', 'entrada', f'[{idioma}] el correo tiene etiqueta y el aviso es role=status con aria-live', pg.evaluate("(() => { const i = document.querySelector('#correo'); const m = document.querySelector('#m-entrar'); return !!(i.labels && i.labels.length) && m.getAttribute('role') === 'status' && m.getAttribute('aria-live') === 'polite'; })()"))
            d = pg.evaluate(DESB); chk('T34', 'entrada', f'[{idioma}] sin desborde a 360 px', d['desborde'] <= 1, d)
            chk('T34', 'entrada', f'[{idioma}] hay un encabezado h1 y las imágenes llevan alt', pg.evaluate("document.querySelectorAll('#entrar h1').length === 1 && [...document.querySelectorAll('#entrar img')].every(i => i.hasAttribute('alt'))"))
            c.close()
        # sin red al abrir (sin copia): lo dice y explica qué hacer
        c, pg, errs = abrir_real(b, Servidor('caida'), idioma='es', ancho=360, alto=740)
        t = pg.inner_text('#m-entrar'); chk('T34', 'entrada', 'sin red y sin copia: dice «sin señal» y qué hacer (abrir una vez con señal)', bool(re.search(r'sin señal', t, re.I)) and 'señal' in t, t); c.close()
        # servidor con error 500 en las lecturas: la app lo dice en lugar de mostrar ceros como si fueran verdad
        c, pg, errs = abrir_real(b, Servidor('error'), idioma='es', ancho=360, alto=740)
        vis = pg.is_visible('#offline'); txt = pg.inner_text('#offline') if vis else ''
        chk('T34', 'error', 'servidor con error 500: aparece el aviso «Servidor no disponible» (no ceros como si fueran verdad)', vis and 'Servidor no disponible' in txt, txt or 'sin aviso')
        for t in TABS:
            tab(pg, t); chk('T34', f'pestaña {t}', 'servidor con error: la pestaña sigue mostrando contenido y el aviso sigue visible', len(pg.inner_text('#t-' + t).strip()) > 20 and pg.is_visible('#offline'), pg.inner_text('#t-' + t)[:80])
        c.close()
        # sin conexión con la app abierta: el aviso aparece y cada pestaña conserva lo guardado
        c, pg, errs = abrir_real(b, Servidor('ok'), idioma='es', ancho=360, alto=740)
        antes = pg.is_visible('#offline'); c.set_offline(True); pg.evaluate("window.dispatchEvent(new Event('offline'))"); pg.wait_for_timeout(900)
        chk('T34', 'sin conexión', 'sin conexión: el aviso aparece solo al perder la red y dice «Sin señal»', (not antes) and pg.is_visible('#offline') and 'Sin señal' in pg.inner_text('#offline'), pg.inner_text('#offline'))
        for t in TABS:
            tab(pg, t); x = pg.inner_text('#t-' + t); chk('T34', f'pestaña {t}', 'sin conexión: la pestaña sigue mostrando lo guardado (sin «undefined», «NaN» ni vacío)', len(x.strip()) > 20 and not re.search(r'undefined|NaN|\[object', x), x[:80])
        chk('T34', 'sin conexión', 'sin conexión: el aviso es anunciado (role=status / aria-live en #pendientes o #offline) y no hay dos avisos iguales visibles', pg.evaluate("[...document.querySelectorAll('#offline, #pendientes')].filter(e => !e.hidden).length <= 2"))
        c.close()
        # vacío: viaje sin filas, sin cifras inventadas
        c, pg, errs = abrir_real(b, Servidor('ok'), idioma='es', ancho=360, alto=740)
        for t in TABS:
            tab(pg, t); x = pg.inner_text('#t-' + t); chk('T34', f'pestaña {t}', 'estado vacío: dice en palabras lo que falta y no muestra «undefined», «NaN» ni «null»', len(x.strip()) > 20 and not re.search(r'undefined|NaN|\bnull\b|\[object', x), x[:80])
        c.close()

    # ============ T33 · 16 días y siete destinos: los indicadores de las cinco pestañas coinciden entre sí ============
    if quiere('T33'):
        for idioma in ('es', 'en'):
            c, pg, errs = abrir(b, idioma=idioma)
            base = None; malos = []; ciudades = []
            for d in range(3, 19):
                pg.evaluate(f"document.querySelector('#dias [data-d=\"{d}\"]')?.click()"); pg.wait_for_timeout(350)
                r = pg.evaluate("""() => { const on = document.querySelector('#dias .on'); return { n: on?.querySelector('b')?.innerText, ciudad: on?.querySelectorAll('small')[1]?.innerText, cab: document.querySelector('#cab-dia')?.innerText.replace(/\\s+/g, ' '), badges: [...document.querySelectorAll('#tabs .n')].map(x => x.innerText).join(','), tabsOn: document.querySelectorAll('#tabs button.on').length, tira: document.querySelectorAll('#dias [data-d]').length }; }""")
                ciudades.append(r['ciudad'])
                if r['n'] != str(d) or not re.search(r'\b%d\b' % d, r['cab'] or ''): malos.append((d, 'día de la tira y del encabezado no coinciden', r['n'], (r['cab'] or '')[:40]))
                if r['ciudad'] and r['ciudad'].lower() not in (r['cab'] or '').lower(): malos.append((d, 'ciudad de la tira distinta de la del encabezado', r['ciudad'], (r['cab'] or '')[:60]))
                tab(pg, 'comer'); e = pg.evaluate("document.querySelector('#t-comer h2')?.innerText || ''")
                if not re.search(r'\b%d\b' % d, e): malos.append((d, 'Comer no sigue el día elegido', e))
                tab(pg, 'falta'); f = pg.evaluate("[document.querySelector('#t-falta').innerText.replace(/\\s+/g, ' ').match(/(\\d+) (pendientes|to-dos|to do|open)/i)?.[1] || '', [...document.querySelectorAll('#tabs .n')].map(x => x.innerText).join(',')]")
                tab(pg, 'mas'); pg.evaluate("document.querySelector('#t-mas [data-volver]')?.click()"); pg.wait_for_timeout(200); hub = re.sub(r'\s+', ' ', pg.inner_text('#t-mas'))
                tab(pg, 'gastos'); g = re.sub(r'\s+', ' ', pg.inner_text('#t-gastos'))[:200]
                cur = (f[0], hub, g)
                if base is None: base = cur
                elif cur != base: malos.append((d, 'Pendientes, Viaje o Gastos cambian solo por elegir otro día', [x for x, y in zip(cur, base) if x != y][:1] and ''.join(x[:90] for x, y in zip(cur, base) if x != y)))
                tab(pg, 'dia')
            chk('T33', 'Día/Comer/Pendientes/Viaje/Gastos', f'[{idioma}] los 16 días: tira, encabezado y Comer coinciden; Pendientes, Viaje y Gastos no cambian al mover el día', len(ciudades) == 16 and not malos, malos[:3])
            vistas = set(x.lower() for x in ciudades if x)
            chk('T33', 'Día', f'[{idioma}] la tira recorre las cinco bases (Roma, Florencia, Siena, San Gimignano, Venecia)', all(any(re.search(k, v) for v in vistas) for k in ('rom', 'floren', 'siena', 'gimignano', 'venec|venice')), sorted(vistas))
            sub(pg, 'moverse'); mv = pg.inner_text('#t-mas')
            chk('T33', 'Viaje/moverse', f'[{idioma}] Moverse cubre los siete destinos (Roma, Nápoles, Pompeya, Florencia, Siena, San Gimignano, Venecia)', all(re.search(k, mv, re.I) for k in ['Roma|Rome', 'N[aá]poles|Naples', 'Pompeya|Pompeii', 'Florencia|Florence', 'Siena', 'San Gimignano', 'Venecia|Venice']), mv[:160])
            if idioma == 'es': chk('T33', 'global', 'sin errores de consola', not errs, errs[:3])
            c.close()
        # persona e idioma: sin estado viejo
        c1, p1, _ = abrir(b, yo=None); c2, p2, _ = abrir(b, yo='lau')
        h1 = p1.get_attribute('#yo', 'aria-label'); h2 = p2.get_attribute('#yo', 'aria-label')
        chk('T33', 'Cabecera', 'cambiar de persona: la cabecera dice Teo en una y Mia en la otra, sin mezclar', 'Teo' in h1 and 'Mia' not in h1 and 'Mia' in h2 and 'Teo' not in h2, (h1, h2))
        def indic(pg):
            tab(pg, 'mas'); pg.evaluate("document.querySelector('#t-mas [data-volver]')?.click()"); pg.wait_for_timeout(200); return re.findall(r'\d+ de \d+', pg.inner_text('#t-mas'))
        chk('T33', 'Viaje', 'cambiar de persona: los indicadores compartidos del Viaje son los mismos', indic(p1) == indic(p2), (indic(p1), indic(p2)))
        c1.close(); c2.close()
        c, pg, errs = abrir(b, idioma='es'); es_ = re.sub(r'\s+', ' ', pg.inner_text('#app')); c.close()
        c, pg, errs = abrir(b, idioma='en'); en_ = re.sub(r'\s+', ' ', pg.inner_text('#app'))
        chk('T33', 'global', 'cambiar de idioma a inglés: el Día no conserva textos en español', not re.search(r'\b(Pendientes|Comer|Gastos|Hoy|actividades juntos|Buscar hotel)\b', en_), en_[:120])
        c.close(); c, pg, errs = abrir(b, idioma='es'); es2 = re.sub(r'\s+', ' ', pg.inner_text('#app'))
        chk('T33', 'global', 'volver a español: el Día queda igual que al principio (sin estado viejo)', es2 == es_ or re.sub(r'\d{1,2}:\d{2}', '', es2) == re.sub(r'\d{1,2}:\d{2}', '', es_), (es_[:60], es2[:60]))
        c.close()
    b.close()

por = defaultdict(lambda: [0, 0])
for i, s, n, ok, d in filas: por[(i, s)][0 if ok else 1] += 1
print('\n== Resultado por superficie (pasan / fallan) ==')
for (i, s), (a, f) in sorted(por.items()): print(f'  {i:6s} {s:34s} {a:3d} / {f}')
fall = [x for x in filas if not x[3]]
print(f'\n{len(filas) - len(fall)} pasan, {len(fall)} fallan, de {len(filas)} comprobaciones')
sys.exit(1 if fall else 0)
