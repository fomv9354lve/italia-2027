# Road to 9.0 · vuelta 5a (T4-a a T4-e, T5 y los dos sueltos): pantalla, con el servidor simulado con rutas del navegador (sin red real).
# Correr: BASE=http://localhost:8842 nice -n 15 python3 scripts/prueba_p9_vuelta5a.py [bloque ...]   (bloques: A B C D E V)
# Idea central: «tabla -> frases que no pueden salir». Con ESA tabla en error y sin copia se recorren todas las pantallas (Día, To do, Comer,
# Gastos, portada de Trip y sus 7 secciones, Cuenta) y ninguna frase de la lista de esa tabla puede estar en el texto visible. Las frases salen
# de los textos de estado vacío y de hallazgo del código; el bloque V comprueba que la lista no es hueca: con la tabla VACÍA pero cargada sí salen.
import os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from p9_vuelta5a_lib import *
SOLO = set(a.upper() for a in sys.argv[1:])
fallas = []; hechas = 0
def ok(n, c, extra=''):
    global hechas; hechas += 1
    print(('  ok ' if c else '  FALLA ') + n + ('' if c else f'   {str(extra)[:360]}'), flush=True)
    if not c: fallas.append(n)
def quiere(b): return not SOLO or b in SOLO

# tabla -> frases (es y en) que afirman algo que depende de ella
G = {
 'hoteles': [r'Sin hotel en', r'no tiene hotel', r'estancias? sin hotel', r'Todavía no hay hotel', r'Hotel que dejan: ninguno', r'Hotel al que llegan: ninguno', r'falta registrar el hotel', r'noches con hotel', r'\d+ de \d+ noches', r'Buscar hotel', r'Hoteles: \d+ ciudades',
             r'No hotel in', r'has no hotel', r'stays? without a hotel', r'No hotel for tonight', r'Hotel you leave: none', r'Hotel you reach: none', r'nights with a hotel', r'Find hotel', r'Hotels: \d+ cities', r'No hotels? yet'],
 'traslados': [r'aún sin boleto', r'Falta el traslado', r'Todavía no hay traslados', r'Traslado: sin registrar', r'falta el boleto', r'Sin boleto todavía', r'traslados resueltos', r'\d+ traslados?\b', r'Traslados: \d+', r'Agregar traslado', r'Agregar boleto',
               r'no ticket yet', r'No transfer planned', r'No transfers yet', r'Transfer: not logged', r'transfers sorted', r'\d+ transfers?\b', r'Add transfer', r'Add ticket'],
 'plan': [r'Todavía no hay nada planeado', r'Todavía no hay reservas', r'Nada del plan pide entrada', r'ninguna actividad pide entrada', r'Primera actividad: ninguna con hora', r'entradas? por reservar', r'falta comprar la entrada', r'Tiempo libre', r'Todavía no hay nada que guardar aquí',
          r'Nothing planned for this day', r'No bookings yet', r'no activity needs a ticket', r'First activity: none', r'entries? to book', r'still need to buy the ticket', r'Free time', r'Nothing to keep here yet'],
 'tareas': [r'Todavía no hay tareas', r'\d+ tareas?\b', r'No tasks yet', r'\d+ tasks?\b', r'Quién cuida a', r'Who takes care of'],
 'pagos': [r'Nada que saldar', r'nada que saldar', r'Todavía no hay nada pagado', r'Todavía no hay pagos repartidos', r'Todavía no ha llegado ninguno', r'sin repartir', r'Llevan \d', r'pago pendiente', r'sin pagar', r'Pago sin dato', r'Pagado hasta ahora', r'por repartir',
           r'Nothing to settle', r'No split payments yet', r'None has arrived yet', r"isn't split yet", r'Spent \d', r'payment pending', r'not paid yet', r'Paid so far', r'to split'],
 'acuerdos': [r'Todavía no hay acuerdos', r'Todavía no están aceptados los acuerdos', r'todavía sin acuerdos', r'Aceptar los acuerdos', r'aún no vigente', r'acuerdos aceptados por los dos', r'no las han aceptado', r'Sin esto no se puede decidir',
              r'No agreements yet', r'agreements accepted by both', r"haven't accepted", r"Without this you can't decide", r'not in force yet', r'Accept the agreements'],
 'slots': [r'Todavía no hay comidas para este día', r'Cenas por votar', r'Comidas por votar', r'No meals', r'Dinners to vote on', r'Meals to vote on'],
 'candidatas': [r'Todavía no hay opciones', r'No queda ninguna', r'No options yet', r'None left'],
 'votos': [r'falta tu voto', r'Te falta un ♥', r'ningún lugar tiene el ♥', r'your vote is missing', r'tiene pecera con mariscos', r'has a live seafood tank'],
 'votos_enviados': [r'todavía no envía', r'Enviaste tu voto', r"hasn't sent theirs", r'You sent your vote'],
 'lugares': [r'Todavía no hay lugares en la lista', r'sin horario guardado', r'sin fuente verificada', r'Agregar punto en el mapa', r'Add a map point', r'No map point', r'Sin punto en el mapa', r'no opening hours on file', r'no verified source', r'Horario sin confirmar', r'tiene pecera con mariscos', r'No places in the list'],
 'presupuesto': [r'Fijar presupuesto', r'Set budget', r'Cambiar presupuesto', r'Change budget', r'de [\d,.]+ € \(todo', r'of €[\d,.]+ \(everything'],
 'viaje': [r'\d+ días? para', r'faltan \d+ días?', r'\d+ days? to go'],
 'perfil': [],
 'por_confirmar': [],
}
# Conteos y resúmenes de pendientes: no pueden salir con cualquier tabla de la que dependa algún aviso caída y sin copia.
CONTEOS = [r'\d+ pendientes?\b', r'\d+ pending\b', r'del itinerario', r'of the itinerary', r'Por revisar: \d+', r'To check: \d+', r'\d+ (avisos?|alerts?) más', r'\d+ more alerts?', r'tienen? fecha límite o fecha de venta', r'importantes? nuevos? desde']
TABLAS_AVISOS = ['viaje', 'hoteles', 'traslados', 'plan', 'slots', 'candidatas', 'votos', 'votos_enviados', 'acuerdos', 'lugares', 'pagos', 'tareas', 'perfil']
# Tablas que dejan todo el texto de ciertas pantallas en «No se pudo cargar» (NUCLEO): ahí no hay nada que afirmar de todos modos.
LEE = [t for t in TABLAS if t not in SECUNDARIAS and t != 'miembros']
def encontradas(o, pats, solo=None):
    res = []
    if not pats: return res
    for k, ls in o.items():
        if solo and k not in solo: continue
        for l in ls:
            if re.search('|'.join(pats), l): res.append((k, l[:140]))
    return res
def sin_desborde(pg): return not pg.evaluate('document.documentElement.scrollWidth > document.documentElement.clientWidth + 1')

with sync_playwright() as p:
    b = p.chromium.launch()
    # ---------- A: cada tabla en error y sin copia (es, 390, Teo) ----------
    if quiere('A'):
        print('# A · cada tabla en error, sin copia (es, 390, Teo)')
        for t in LEE:
            o, av, er, ab = escenario(b, [t], 'no', 'es', 390, 'osv')
            o7 = escenario(b, [t], 'no', 'es', 390, 'osv', dia=7, pantallas=[('dia', None)])[0] if t in ('hoteles', 'traslados', 'plan', 'viaje') else {}
            o.update({'dia7': o7.get('dia', [])})
            ok(f'A {t}: la app abre, sin errores de JS y con aviso', ab and not er and av != '', (ab, er[:1], av))
            hallado = encontradas(o, G.get(t, []))
            ok(f'A {t}: ninguna frase prohibida de esta tabla en ninguna pantalla', not hallado, hallado[:4])
            if t in TABLAS_AVISOS:
                h2 = encontradas(o, CONTEOS)
                ok(f'A {t}: ningún conteo de pendientes ni de avisos', not h2, h2[:4])
            if t in TABLAS_AVISOS and t not in ('viaje', 'plan'):
                nl = [l for l in o.get('dia', []) if re.search(r'así que no se muestran los avisos', l)]
                ok(f'A {t}: Día dice UNA vez qué no se pudo cargar', len(nl) == 1, nl)
    # ---------- V: la lista no es hueca: con la tabla VACÍA pero cargada sí salen sus frases ----------
    if quiere('V'):
        print('# V · con la tabla vacía y cargada sí salen sus frases (la lista de A no es hueca)')
        for t in ['hoteles', 'traslados', 'plan', 'tareas', 'pagos', 'acuerdos', 'slots', 'lugares']:  # candidatas queda fuera: su estado vacío solo se ve con los acuerdos aceptados y en la demo no lo están
            o, av, er, ab = escenario(b, [], 'no', 'es', 390, 'osv', vacias=[t])
            hallado = encontradas(o, G[t])
            ok(f'V {t}: vacía y cargada, la app dice lo que dice una tabla vacía', bool(hallado) and not [1 for k, ls in o.items() for l in ls if 'No se pudo cargar' in l], hallado[:2])
        o, av, er, ab = escenario(b, [], 'no', 'en', 390, 'osv', vacias=['hoteles'])
        ok('V hoteles (en): vacía y cargada sí dice que faltan hoteles', bool(encontradas(o, G['hoteles'])))
        o, *_ = escenario(b, [], 'no', 'es', 390, 'osv', vacias=['presupuesto'])
        ok('V presupuesto: vacía y cargada sí ofrece «Fijar presupuesto»', bool(encontradas(o, [r'Fijar presupuesto'])))
    # ---------- B: en inglés, 360 px, con Mia ----------
    if quiere('B'):
        print('# B · en, 360 px, Mia')
        for t in ['hoteles', 'traslados', 'plan', 'pagos', 'presupuesto', 'lugares', 'acuerdos', 'tareas', 'slots']:
            c, pg, er = nuevo(b, 'en', 360, 'lau'); ST['fail'] = set(); ST['code'] = 500; ST['sin_red'] = False; ST['vacio'] = set(); ST['fail'] = {t}
            ir(pg); o = recorrer(pg); desb = [k for k in ['dia', 'falta', 'comer', 'gastos', 'mas'] if (ir_a(pg, k), not sin_desborde(pg))[1]]
            av = pg.evaluate("(document.querySelector('#r9-carga')||{}).innerText||''")
            c.close()
            hallado = encontradas(o, G.get(t, []))
            ok(f'B {t} (en, 360, Mia): sin frases prohibidas', not hallado and not er, (hallado[:3], er[:1]))
            if t in TABLAS_AVISOS: ok(f'B {t} (en, 360, Mia): sin conteos', not encontradas(o, CONTEOS), encontradas(o, CONTEOS)[:3])
            ok(f'B {t} (en, 360, Mia): aviso en inglés y sin desborde', re.search(r"Couldn't load", av) and not desb, (av, desb))
    # ---------- C: varias tablas, con y sin copia, y copia parcial ----------
    if quiere('C'):
        print('# C · 4 de 20, 19 de 20 y 20 de 20; sin copia, con copia y con copia parcial')
        cuatro = ['viaje', 'hoteles', 'pagos', 'traslados']
        o, av, er, ab = escenario(b, cuatro, 'no')
        todo = encontradas(o, G['hoteles'] + G['traslados'] + G['pagos'] + CONTEOS)
        ok('C 4 de 20 sin copia: ni hotel, ni traslado, ni pago, ni conteo afirmado', ab and not todo and not er, (todo[:4], er[:1]))
        o, av, er, ab = escenario(b, cuatro, 'si')
        ok('C 4 de 20 con copia: se ve la copia (hotel, traslado y pago) y el aviso dice que es lo guardado', ab and any('Hotel de prueba' in l for ls in o.values() for l in ls) and 'No se pudo actualizar' in av and 'lo guardado' in av and not re.search(r'\.\.', av), av)
        ok('C 4 de 20 con copia: no se oculta nada por falta de datos', not [1 for ls in o.values() for l in ls if 'No es que esté vacío' in l])
        diecinueve = [t for t in TABLAS if t != 'miembros']
        o, av, er, ab = escenario(b, diecinueve, 'no')
        ok('C 19 de 20 sin copia: abre y no afirma nada derivado', ab and not er and not encontradas(o, sum((G[t] for t in G), []) + CONTEOS), (er[:1], encontradas(o, sum((G[t] for t in G), []) + CONTEOS)[:4]))
        o, av, er, ab = escenario(b, diecinueve, 'si')
        ok('C 19 de 20 con copia: abre con la copia', ab and any('Hotel de prueba' in l for ls in o.values() for l in ls), av)
        o, av, er, ab = escenario(b, TABLAS, 'no')
        ok('C 20 de 20 sin copia: no abre y lo dice sin afirmar nada', not ab)
        o, av, er, ab = escenario(b, TABLAS, 'si')
        ok('C 20 de 20 (con miembros) con copia: abre con la copia y lo dice (suelto 1)', ab and any('Hotel de prueba' in l for ls in o.values() for l in ls) and not er, (ab, er[:1]))
        # copia parcial: hoteles nunca tuvo copia; traslados sí
        o, av, er, ab = escenario(b, ['hoteles', 'traslados'], 'parcial', sin_copia_de=['hoteles'])
        ok('C copia parcial: hoteles (sin copia) no afirma nada', ab and not encontradas(o, G['hoteles']), encontradas(o, G['hoteles'])[:3])
        ok('C copia parcial: traslados (con copia) sí se ve en Traslados', any('Roma a Florencia' in l for l in o.get('mas:transport', [])), o.get('mas:transport', [])[:6])
        ok('C copia parcial: el aviso separa «no se pudo cargar» (hoteles) y «no se pudo actualizar» (traslados)', 'No se pudo cargar: hoteles' in av and 'No se pudo actualizar: traslados' in av, av)
        ok('C copia parcial: sin conteos (falta hoteles)', not encontradas(o, CONTEOS), encontradas(o, CONTEOS)[:3])
        o, av, er, ab = escenario(b, ['plan', 'pagos'], 'parcial', sin_copia_de=['pagos'], idi='en', w=360, rol='lau')
        ok('C copia parcial (en, 360, Mia): pagos sin copia no afirma, plan con copia se ve', ab and not encontradas(o, G['pagos']) and 'Couldn\'t load: payments' in av and "Couldn't update: day plans" in av, av)
    # ---------- D: un defecto, una comprobación ----------
    if quiere('D'):
        print('# D · defecto por defecto')
        o, av, er, ab = escenario(b, ['hoteles'], 'no')
        ok('T4-a Día no dice «Sin hotel en Roma» con hoteles caído', not encontradas(o, [r'Sin hotel', r'Todavía no hay hotel'], ['dia']), encontradas(o, [r'Sin hotel'], ['dia']))
        ok('T4-a To do no dice «4 estancias sin hotel» ni «Sin hotel en Roma» con hoteles caído', not encontradas(o, [r'estancias? sin hotel', r'Sin hotel en', r'Buscar hotel'], ['falta']), encontradas(o, [r'sin hotel'], ['falta']))
        o, av, er, ab = escenario(b, ['traslados'], 'no', dia=7)
        ok('T4-a traslados caído: ni «aún sin boleto», ni «falta el traslado», ni «Traslados: N»', not encontradas(o, [r'aún sin boleto', r'Falta el traslado', r'Traslados: \d', r'traslados? sin boleto']), encontradas(o, [r'boleto'])[:3])
        o, av, er, ab = escenario(b, ['plan'], 'no')
        ok('T4-a plan caído: Reservas y Documentos no dicen «no hay reservas» ni «entradas por reservar»', not encontradas(o, G['plan']), encontradas(o, G['plan'])[:3])
        o, av, er, ab = escenario(b, ['tareas'], 'no')
        ok('T4-a tareas caído: ni «Todavía no hay tareas» ni la tarea de la mascota', not encontradas(o, G['tareas']), encontradas(o, G['tareas'])[:3])
        o, av, er, ab = escenario(b, ['pagos'], 'no')
        ok('T4-a pagos caído: ni «pago pendiente» en estancias ni «Pago sin dato» en reservas ni «Nada que saldar»', not encontradas(o, G['pagos']), encontradas(o, G['pagos'])[:3])
        o, av, er, ab = escenario(b, ['acuerdos'], 'no')
        ok('T4-a acuerdos caído: Comer no dice que las reglas de voto no están aceptadas', not encontradas(o, G['acuerdos']), encontradas(o, G['acuerdos'])[:3])
        o, av, er, ab = escenario(b, ['lugares'], 'no')
        ok('T4-a lugares caído: ni «Agregar punto en el mapa» ni «Por revisar: 0 avisos»', not encontradas(o, G['lugares'] + [r'Por revisar: \d']), encontradas(o, G['lugares'] + [r'Por revisar: \d'])[:3])
        # T4-b: portada de Trip con tablas caídas, esperando a que termine la lectura asíncrona de Documentos y Actividad
        ST['fail'] = set(); ST['code'] = 500; ST['sin_red'] = False; ST['vacio'] = set()
        c, pg, er = nuevo(b, 'es', 390); ST['fail'] = {'viaje', 'hoteles', 'pagos', 'traslados'}; ir(pg, 3500); ir_a(pg, 'mas'); pg.wait_for_timeout(3500)
        txt = pg.evaluate("document.querySelector('#t-mas').innerText")
        ok('T4-b portada: Documentos no dice «Todavía no hay reservas…»', 'Todavía no hay reservas' not in txt and 'No se pudo cargar' in pg.evaluate("document.querySelector('#hub-docs')?.innerText||''"), pg.evaluate("document.querySelector('#hub-docs')?.innerText||''"))
        ok('T4-b portada: Actividad no dice «Todavía no hay cambios.»', 'Todavía no hay cambios' not in txt and 'No se pudo cargar' in pg.evaluate("document.querySelector('#hub-act')?.innerText||''"), pg.evaluate("document.querySelector('#hub-act')?.innerText||''"))
        ok('T4-b portada: la línea «N pendientes» no sale (da un conteo falso)', not re.search(r'\d+ pendientes', txt) and 'así que no se muestran los avisos ni los conteos' in txt, txt[-300:])
        ok('T4-b ningún contador de la barra de pestañas ni de la cabecera afirma un conteo', not pg.evaluate("document.querySelectorAll('#tabs [data-t=falta] .n').length"))
        c.close()
        # T4-c
        o, av, er, ab = escenario(b, ['presupuesto'], 'no', pantallas=[('gastos', None)])
        ok('T4-c Gastos con presupuesto caído: sin «Fijar presupuesto», sin «de 6,000 €» y lo dice', not encontradas(o, [r'Fijar presupuesto', r'Cambiar presupuesto', r'de [\d,.]+ €']) and any('No se pudo cargar presupuesto' in l for l in o['gastos']), o['gastos'][:12])
        c, pg, er = nuevo(b, 'es', 390); ST['fail'] = {'presupuesto'}; ir(pg); ir_a(pg, 'gastos')
        ok('T4-c Gastos con presupuesto caído: no existe el botón de fijar presupuesto', pg.locator('[data-gt-meta]').count() == 0)
        c.close()
        # T4-d
        for idi in ('es', 'en'):
            o, av, er, ab = escenario(b, ['hoteles'], 'si', idi, pantallas=[('dia', None)])
            ok(f'T4-d ({idi}) el aviso con copia no tiene doble punto y dice la hora', not re.search(r'\.\.', av) and re.search(r'\d:\d\d', av), av)
        # T4-e: barra «Servidor no disponible» con copia y su Reintentar
        ST['fail'] = set(); ST['code'] = 500; ST['sin_red'] = False; ST['vacio'] = set()
        c, pg, er = nuevo(b, 'es', 390); ir(pg); ST['sin_red'] = True
        pg.evaluate("window.dispatchEvent(new Event('offline'))"); pg.reload(); pg.wait_for_timeout(4500)
        barra = pg.evaluate("(()=>{const o=document.querySelector('#offline');return o&&!o.hidden?{t:o.innerText,b:[...o.querySelectorAll('button')].map(x=>[x.innerText,x.getAttribute('aria-label')])}:null})()")
        ok('T4-e la barra con copia trae su «Reintentar»', barra and any(x[0] == 'Reintentar' for x in barra['b']) and 'lo guardado' in barra['t'], barra)
        if barra and barra['b']:
            ST['sin_red'] = False; pg.click('#offline button'); pg.wait_for_timeout(3500)
            ok('T4-e «Reintentar» con el servidor de vuelta quita la barra', pg.evaluate("document.querySelector('#offline').hidden"), pg.evaluate("document.querySelector('#offline').innerText"))
        ST['sin_red'] = False; c.close()
        # Suelto 2: nombres de «Conectar» en la misma pintada
        for idi, rol in (('es', 'osv'), ('en', 'lau')):
            ST['fail'] = set(); c, pg, er = nuevo(b, idi, 360 if idi == 'en' else 390, rol); ir(pg)
            pg.evaluate("document.querySelector('#yo').click()")
            nombres = pg.evaluate("[...document.querySelectorAll('#t-cuenta [data-cred=emitir]')].map(x=>x.getAttribute('aria-label'))")
            ok(f'suelto 2 ({idi}, {rol}): los seis «{"Conectar" if idi=="es" else "Connect"}» ya tienen nombre propio en la misma pintada', len(nombres) == 6 and len(set(nombres)) == 6 and all(n and ':' in n for n in nombres), nombres)
            c.close()
        # T5
        ST['fail'] = set(); c, pg, er = nuevo(b, 'es', 390); ir(pg); ir_a(pg, 'mas')
        ds = pg.evaluate("[...document.querySelectorAll('.bandeja [data-accion=descartar]')].map(x=>x.getAttribute('aria-label')||x.innerText)")
        ok('T5 los dos «Descartar» de la bandeja nombran lo que descartan', len(ds) == 2 and len(set(ds)) == 2 and any('pago' in d.lower() for d in ds) and any('reserva' in d.lower() for d in ds), ds)
        c.close()
        ST['fail'] = set(); c, pg, er = nuevo(b, 'en', 360, 'lau'); ir(pg); ir_a(pg, 'mas')
        ds = pg.evaluate("[...document.querySelectorAll('.bandeja [data-accion=descartar]')].map(x=>x.getAttribute('aria-label')||x.innerText)")
        ok('T5 (en, 360, Mia) los dos «Discard» nombran lo que descartan', len(ds) == 2 and len(set(ds)) == 2 and any('payment' in d.lower() for d in ds) and any('booking' in d.lower() for d in ds), ds)
        c.close()
    # ---------- E: sin fallas nada cambia ----------
    if quiere('E'):
        print('# E · sin fallas del servidor')
        o, av, er, ab = escenario(b, [], 'no')
        ok('E sin fallas: no hay aviso de carga ni línea de «no se pudo cargar»', av == '' and not [1 for ls in o.values() for l in ls if 'No se pudo cargar' in l or 'así que no se muestran' in l], av)
        ok('E sin fallas: To do sigue contando y diciendo «estancias sin hotel»; Día dice «Sin hotel en…»; Gastos ofrece el presupuesto', encontradas(o, [r'estancias? sin hotel'], ['falta']) and encontradas(o, [r'\d+ pendientes'], ['falta']) and encontradas(o, [r'Cambiar presupuesto'], ['gastos']) and encontradas(o, [r'Documentos de viaje'], ['mas']), 'faltan')
        ok('E sin fallas: la portada cuenta hoteles («4 de 15») y su línea de pendientes sale', encontradas(o, [r'4 de 15'], ['mas']) and encontradas(o, [r'\d+ pendientes: '], ['mas']))
    b.close()
print(f'\n{hechas - len(fallas)} pasan, {len(fallas)} fallan de {hechas}')
if fallas: print('FALLAN:', *fallas, sep='\n  ')
sys.exit(1 if fallas else 0)
