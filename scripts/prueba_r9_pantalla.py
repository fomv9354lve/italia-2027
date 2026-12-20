# Road to 9.0 · pruebas por la interfaz en la demo: T01 (hub), T03, T04, T05, T07, T08, T09, T10, T11, T15, T33, T34 y los efectos de mutación del esquema 03.
# Los fixtures F01 a F03 se aplican interceptando web/muestra.js (web/ no se toca). Un navegador a la vez.
# Correr: BASE=http://localhost:8807 nice -n 15 python3 scripts/prueba_r9_pantalla.py
import os, re, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'r9'))
from playwright.sync_api import sync_playwright
from chk import chk, no_corrida, bloqueada, seguro, fin
import pw_r9 as P
BASE = os.environ.get('BASE', 'http://localhost:8807')
RAIZ = P.RAIZ
APP = open(os.path.join(RAIZ, 'web/app.js'), encoding='utf-8').read()
def hub(pg):
    P.tab(pg, 'mas'); pg.evaluate("document.querySelector('#t-mas [data-volver]')?.click()"); pg.wait_for_timeout(250)
    return P.texto(pg, '#t-mas')
def todo(pg): P.tab(pg, 'falta'); return P.texto(pg, '#t-falta')
def cartas_comer(pg):
    pg.evaluate("document.querySelectorAll('#t-comer details').forEach(x => x.open = true)")
    return pg.evaluate("(() => { const o = {}; document.querySelectorAll('#t-comer .comer-bloque').forEach(s => { o[s.querySelector('h3').textContent.trim()] = [...s.querySelectorAll('.op-comida:not(.op-ref) h4')].map(h => h.textContent.trim()); }); return o; })()")
def ficha(pg, nombre):
    return pg.evaluate("(n) => [...document.querySelectorAll('#t-comer .op-comida:not(.op-ref)')].find(a => a.querySelector('h4').textContent.trim() === n)?.innerText || ''", nombre)

with sync_playwright() as pw:
    b = pw.chromium.launch()
    # ================= F01: viaje vacío parcial =================
    c, pg, errs = P.abrir(b, BASE, 'F01+F03')
    h = hub(pg)
    # [árbitro] Plan T09: «5 bases, 15 noches». La portada cuenta noches (cobertura parcial por noche, S01.1); las bases completas viven en Stays («n de 5 bases»).
    chk('T09', 'F01 Viaje: «0 de 15 noches» con hotel (cinco bases, 15 noches)', bool(re.search(r'HOTELES\s*0 de 15\s+noches', h)), h[:300])
    chk('T01', 'F01 Viaje: «0 de 4» traslados con boleto', bool(re.search(r'TRASLADOS\s*0 de 4', h)), h[:300])
    chk('T01', 'F01 Viaje: Juntos muestra una cifra «0 de 5» por los dos (H2) y avisa que sin eso no se decide la cena', bool(re.search(r'(Juntos|Together)\s*0 (de|of) 5', h, re.I)) and 'Sin esto no se puede decidir la cena' in h, h[:400])
    P.sub(pg, 'stays'); st = P.texto(pg, '#t-mas')
    chk('T09', 'F01 Stays: dice que faltan las 5 bases (Roma, Napoles, Florencia, Siena, Venecia)', all(x in st for x in ['Roma', 'Napoles', 'Florencia', 'Siena', 'Venecia']) and 'sin hotel' in st.lower(), st[:300])
    chk('T09', 'F01 Stays: muestra las 15 noches (cobertura total del viaje, p. ej. «0 de 15 noches»)', bool(re.search(r'\b15\s*(noches|nights)|0 de 15', st)), 'Stays solo dice «Todavía sin hotel: …» y «Todavía no hay hoteles»: ' + st[:200].replace('\n', ' '))
    nb = pg.evaluate("[...document.querySelectorAll('#t-mas button, #t-mas a')].filter(x => /Buscar hotel|Find hotel/.test(x.textContent)).length")
    ny = pg.evaluate("[...document.querySelectorAll('#t-mas button, #t-mas a')].filter(x => /Ya reserv|Already booked/.test(x.textContent)).length")
    chk('T09', 'F01 Stays: acciones «Buscar hotel» y «Ya reservé» preconfiguradas por cada una de las 5 bases', nb >= 5 and ny >= 5, f'buscar={nb} ya_reservé={ny} (hoy una sola acción general)')
    td = todo(pg)
    chk('T01', 'F01 To do: «Cenas por votar: 15»', 'Cenas por votar: 15' in td, re.findall(r'Cenas por votar[^\n]*', td))
    # [árbitro] Pendientes agrupa las ciudades sin hotel (la primera a la vista y «4 ciudades más» plegadas): se despliegan los grupos y se cuentan las filas y los accesos de cada base.
    pg.evaluate("document.querySelectorAll('#t-falta details').forEach(x => x.open = true)"); td = P.texto(pg, '#t-falta')
    nbt = pg.evaluate("[...document.querySelectorAll('#t-falta button')].filter(x => /Buscar hotel/.test(x.textContent)).length")
    nyt = pg.evaluate("[...document.querySelectorAll('#t-falta button')].filter(x => /Ya reserv/.test(x.textContent)).length")
    chk('T09', 'F01 To do (grupos desplegados): una fila legible «Sin hotel en …» por cada base (5), cada una con su Buscar hotel y su Ya reservé', len(re.findall(r'Sin hotel en', td)) == 5 and nbt == 5 and nyt == 5, f'filas con texto={len(re.findall(r"Sin hotel en", td))} botones Buscar hotel={nbt} Ya reservé={nyt}: ' + ' | '.join(re.findall(r'Sin hotel en[^\n]*', td)))
    chk('T09', 'F01 To do: las 4 transiciones aparecen como traslados por planear', 'Traslados: 4' in td, re.findall(r'Traslados: \d', td))
    votar = pg.evaluate("[...document.querySelectorAll('#t-falta button')].filter(x => /^Votar$/.test(x.textContent.trim())).length")
    chk('T06', 'F01 To do con 0/5 acuerdos: ninguna fila invita a «Votar» (el prerrequisito es aceptar acuerdos)', votar == 0 and not re.search(r'Te toca[^\n]*\n?Cena|Te toca\s*\n?\s*Cena|Tu turno|Your turn', td) and len(re.findall(r'Te toca\s*Cena', td)) == 0, f'botones «Votar»={votar}; filas «Te toca Cena…»={len(pg.evaluate("[...document.querySelectorAll(\'#t-falta .hall\')].filter(x => /Te toca/.test(x.innerText) && /Cena/.test(x.innerText)).map(x => 1)"))}')
    chk('T06', 'F01 To do con 0/5: un solo prerrequisito accionable («Aceptar acuerdos») en lugar de 15 votos', bool(re.search(r'Aceptar (los )?acuerdos|Review (the )?agreements|Estoy de acuerdo', td)), 'sin acción de aceptar acuerdos; ' + ' | '.join(re.findall(r'(?:Cena|Cenas)[^\n]*', td))[:200])
    # Eat y Day: el voto no se ofrece con acuerdos pendientes.
    P.tab(pg, 'comer'); ct = P.texto(pg, '#t-comer')
    chk('T06', 'F01 Eat con 0/5: no ofrece votar (sin botones ♥/✕ habilitados ni «Tu turno»)', not re.search(r'Tu turno|Your turn', ct) and pg.evaluate("[...document.querySelectorAll('#t-comer button')].filter(x => /♥|✕|Votar/.test(x.textContent) && !x.disabled).length") == 0, 'Eat deja votar con los acuerdos pendientes')
    P.dia(pg, 3); dt = P.texto(pg, '#dia')
    chk('T06', 'F01 Day con 0/5: la comida ancla no invita a votar', not re.search(r'Tu turno|Your turn|Votar', dt), re.findall(r'.{40}Votar.{20}', dt)[:2])
    # T33: distintas fechas/ciudades/usuario
    dias = pg.evaluate("[...document.querySelectorAll('#dias [data-d]')].length")
    chk('T33', 'F01 la tira de días tiene 16 días (3 al 18)', dias == 16, dias)
    lista = []
    for d, ciudad in [(3, 'Roma'), (8, 'Napoles'), (12, 'Florencia'), (15, 'Siena'), (17, 'Venecia')]:
        P.dia(pg, d); P.tab(pg, 'comer'); t = P.texto(pg, '#t-comer'); lista.append((d, ciudad, f'{d} de mayo' in t[:120]))
    chk('T33', 'F01 Eat sigue el día elegido en cinco días de cinco bases (título «Dónde comer el N de mayo»)', all(x[2] for x in lista), lista)
    P.sub(pg, 'moverse'); mv = P.texto(pg, '#t-mas')
    chk('T33', 'F01 Moverse cubre los siete destinos (Roma, Nápoles, Pompeya, Florencia, Siena, San Gimignano, Venecia)', all(x in mv for x in ['Roma', 'Pompeya', 'Florencia', 'Siena', 'San Gimignano', 'Venecia']) and bool(re.search(r'N[aá]poles', mv)), mv[:200])
    c2, pg2, e2 = P.abrir(b, BASE, 'F01+F03', yo='lau')
    h2 = hub(pg2)
    nums = lambda t: re.findall(r'(?:HOTELES|TRASLADOS)\s*(\d+ de \d+)', t)
    chk('T33', 'F01 cambiar de usuario (Mia): los indicadores del hub son los mismos (0 de 5 hoteles, 0 de 4 traslados)', nums(h) == nums(h2) and bool(re.search(r'(JUNTOS|TOGETHER)\s*0 (de|of) 5', h2, re.I)), (nums(h), nums(h2)))
    c2.close()
    chk('T01', 'F01 sin errores de consola', not errs, errs[:3]); c.close()

    # ================= F01 + F06: efecto de mutación «alta de hotel» =================
    c, pg, errs = P.abrir(b, BASE, 'F01')
    td0 = todo(pg); n0 = int(re.search(r'(\d+) pendientes', td0).group(1)); sin0 = len(re.findall(r'Sin hotel en', td0))
    # La demo no guarda el formulario «Ya reservé» (no hay gancho de mutación): el alta se emula en E con el mismo registro y se repinta; lo que se prueba es el recálculo.
    pg.evaluate("window.__it27.E.hoteles.push({ id: 'r9-h1', ciudad: 'Roma', nombre: 'Hotel R9 de prueba', desde: 3, hasta: 7, checkin: '14:00' }); window.__it27.pintar()"); pg.wait_for_timeout(500)
    ok_form = 'ok'
    if ok_form != 'ok':
        bloqueada('T13', 'alta de hotel desde «Ya reservé»: Trip y To do recalculan la cobertura', 'no se pudo enviar el formulario en la demo: ' + ok_form)
    else:
        h3 = hub(pg); td3 = todo(pg)
        chk('T13', 'alta de hotel Roma 3→7: Trip pasa a «4 de 15 noches» con hotel (las 4 noches de Roma)', bool(re.search(r'HOTELES\s*4 de 15\s+noches', h3)), h3[:200])
        nb3 = pg.evaluate("[...document.querySelectorAll('#t-falta button')].filter(x => /Buscar hotel/.test(x.textContent)).length")
        chk('T13', 'alta de hotel: To do pierde «Sin hotel en Roma» y quedan 4 bases por buscar', 'Sin hotel en Roma' not in td3 and nb3 == 4, (nb3, re.findall(r'Sin hotel en[^\n]*', td3)))
        P.sub(pg, 'stays'); s3 = P.texto(pg, '#t-mas')
        chk('T13', 'alta de hotel: Stays lista el hotel nuevo y ya no dice que falta Roma', 'Hotel R9 de prueba' in s3 and 'sin hotel: Napoles' in s3.replace('Todavía ', 'Todavía ').replace('Todavía sin hotel', 'sin hotel') or ('Hotel R9 de prueba' in s3 and 'Roma, Napoles' not in s3), s3[:250])
        # editar y eliminar: el hotel de Roma 3→7 se parte (parcial) y se borra: las noches vuelven a ser pendientes
        pg.evaluate("window.__it27.E.hoteles.forEach(x => x.borrado = new Date().toISOString()); window.__it27.pintar()"); pg.wait_for_timeout(400)
        td4 = todo(pg)
        chk('T13', 'eliminar el hotel: To do vuelve a pedir Roma y Trip vuelve a «0 de 15 noches»', 'Sin hotel en Roma' in td4 and bool(re.search(r'HOTELES\s*0 de 15\s+noches', hub(pg))), '')
    chk('T13', 'alta de hotel: sin errores de consola', not errs, errs[:3]); c.close()

    # ================= F02: alimentación =================
    c, pg, errs = P.abrir(b, BASE, 'F01+F02')
    P.dia(pg, 3); P.tab(pg, 'comer'); B = cartas_comer(pg)
    chk('T05', 'F02 Eat día 3: Armando 20:30 (slot de cena) NO aparece en la ficha del Almuerzo', not any('Armando' in n for n in B.get('Almuerzo', [])), B)
    chk('T05', 'F02 Eat día 3: Armando sí aparece en la Cena', any('Armando' in n for n in B.get('Cena', [])), B)
    rif = ficha(pg, 'Rifugio Romano')
    chk('T04', 'F02 Rifugio Romano (menú no comprobado): no dice «Sirve para los dos»', rif != '' and 'Sirve para los dos' not in rif, rif[:300] or 'la ficha no aparece')
    # v53 UX-03 (ENTREGA_V53_UI): el «sin verificar» de lugar, menú, platos y horario se dice UNA vez arriba de la sección; la tarjeta no lo repite.
    aviso = pg.evaluate("[...document.querySelectorAll('#t-comer .aviso-sin-verificar')].map(x => x.innerText)")
    chk('T04', 'F02 Rifugio Romano: el «sin verificar» se dice una vez arriba de la sección (menú y platos incluidos)', len(aviso) == 1 and 'menú' in aviso[0] and 'sin verificar' in aviso[0], aviso)
    chk('T04', 'F02 Rifugio Romano: la tarjeta no repite «sin verificar»', rif != '' and 'sin verificar' not in rif.lower(), rif[:300])
    chk('T04', 'F02 Rifugio Romano (v52): la evidencia retirada (pecera por OSM) no se menciona', rif != '' and not re.search(r'pecera|OpenStreetMap', rif, re.I), re.findall(r'Pecera[^\n]*', rif))
    arm = ficha(pg, 'Armando al Pantheon')
    chk('T04', 'F02 Armando (v52): plato con fuente para cada quien: dice «Sirve para los dos» y no menciona la pecera', 'Sirve para los dos' in arm and not re.search(r'pecera', arm, re.I), arm[:200])
    P.dia(pg, 4); P.tab(pg, 'comer'); B4 = cartas_comer(pg); seu = ficha(pg, 'Seu Pizza (ejemplo)')
    chk('T04', 'F02 Seu Pizza martes (horario en conflicto): aparece con «fuentes en conflicto», no como abierto', seu == '' or re.search(r'fuentes en conflicto|en conflicto', seu) is not None, seu[:300])
    chk('T04', 'F02 Seu Pizza martes: no dice «abierto» ni «Horario verificado»', not re.search(r'Horario verificado|Abierto\b', seu), seu[:300])
    todos = [n for k, v in B4.items() for n in v]
    chk('T05', 'F02 bar Drink Kong (Campo Marzio): no es opción de Almuerzo ni de Cena (por tipo de local)', not any('Drink Kong' in n for k in ('Almuerzo', 'Cena') for n in B4.get(k, [])), B4)
    chk('T04', 'F02 sin errores de consola', not errs, errs[:3]); c.close()

    # ================= F03: itinerario (T07 QA fuera del conteo real) =================
    c, pg, errs = P.abrir(b, BASE, 'F01+F03')
    h = hub(pg); td = todo(pg)
    chk('T07', 'F03 la fila de QA («QA Prueba de choque») no entra en el conteo real de pendientes ni en el denominador de Reservas', 'QA Prueba' not in td and re.search(r'RESERVAS\s*0 de 3', h) is not None, 'la fila QA entra en pendientes: ' + ' | '.join(re.findall(r'[^\n]*QA[^\n]*', td)))
    P.sub(pg, 'reservas'); rv = P.texto(pg, '#t-mas')
    # [árbitro] Plan T11: «acción directa sin inventar enlaces». El dato oficial dice «no confirmado» para Borghese: ahí NO hay enlace y la fila lo dice; la Bienal (oficial) sí lo trae.
    # Cada pendiente debe tener enlace https o la leyenda «sin enlace oficial confirmado»; y al menos uno tiene enlace (si ninguno, la acción directa no existe). Lo que no puede pasar: una fila con ninguna de las dos.
    filas = pg.evaluate("[...document.querySelectorAll('#t-mas .hall')].filter(x => /Por reservar|sin reservar/.test(x.innerText)).map(x => ({ t: x.innerText.split('\\n')[0], links: [...x.querySelectorAll('a[href^=http]')].map(a => a.href), leyenda: /sin enlace oficial confirmado/i.test(x.innerText) }))")
    chk('T11', 'Reservas: cada pendiente trae un acceso directo al sitio oficial verificado o dice «sin enlace oficial confirmado» (nunca un enlace inventado)', len(filas) >= 2 and all(f['links'] or f['leyenda'] for f in filas) and any(f['links'] for f in filas) and all(not (f['links'] and f['leyenda']) for f in filas), filas)
    chk('T11', 'Reservas: cada pendiente permite registrar que ya está reservada («Ya reservé» / «Ya la tengo»)', bool(re.search(r'Ya reserv|Ya la tengo|Already booked', rv)), rv[:200].replace('\n', ' '))
    links = pg.evaluate("[...document.querySelectorAll('#t-mas a[href]')].map(a => a.href)")
    chk('T11', 'Reservas: ningún enlace inventado o de compra (solo https de dominios del dato)', all(x.startswith('https://') for x in links) and not any('checkout' in x or 'pay' in x for x in links), links)
    P.sub(pg, 'transport'); tt = P.texto(pg, '#t-mas')
    chk('T10', 'Transport: el requisito se distingue del plan («previsto en el itinerario» y «Sin boleto» por separado)', 'previsto en el itinerario' in tt and 'Sin boleto' in tt, tt[:250])
    pg.evaluate("[...document.querySelectorAll('#t-mas button')].find(x => /Agregar traslado/.test(x.textContent)).click()"); pg.wait_for_timeout(500)
    campos = pg.evaluate("Object.fromEntries([...document.querySelectorAll('input,select,textarea')].filter(e => e.offsetParent).map(e => [e.name, e.value]))")
    chk('T10', 'Transport: «Roma a Napoles» abre con el día 7 ya puesto, sin editarlo', campos.get('d') == '7' and campos.get('de') == 'Roma' and campos.get('a') == 'Napoles', campos)
    chk('T10', 'Transport: el formulario ofrece los campos de la ola (estación, hora de salida y llegada, modalidad y operador [antes un solo campo «medio»], costo, límite de compra)', all(k in campos for k in ['estacion_sale', 'estacion_llega', 'sale', 'llega', 'modalidad', 'operador', 'costo_eur', 'compra_antes']), list(campos))
    chk('T10', 'Transport: el formulario de un requisito no pide el día otra vez como «alta adicional» (el día viene del requisito)', pg.evaluate("document.querySelector('input[name=d]')?.readOnly === true || document.querySelector('input[name=d]')?.type === 'hidden'"), 'el campo «d» es editable: se puede cambiar el día del requisito al registrar el plan')
    chk('T14', 'Transport: precio negativo en el formulario se rechaza con mensaje', (lambda: (pg.evaluate("(() => { const i = document.querySelector('input[name=costo_eur]'); i.value = '-50'; i.dispatchEvent(new Event('input', {bubbles: true})); return i.validity.valid === false || i.min === '0'; })()")))(), 'costo_eur acepta -50 (sin min=0)')
    chk('T14', 'Transport: fecha límite de compra posterior al viaje se rechaza o avisa', pg.evaluate("(() => { const i = document.querySelector('input[name=compra_antes]'); return !!(i && (i.max || /2032-05/.test(i.max || ''))); })()"), 'compra_antes sin tope (max) en la fecha del viaje')
    chk('T10', 'Transport: sin errores de consola', not errs, errs[:3]); c.close()

    # ================= T15: reserva externa, gratis, impaga, parcial, cancelada =================
    c, pg, errs = P.abrir(b, BASE, 'F01')
    pg.evaluate("""(() => { const E = window.__it27.E; const p = (id, txt, extra) => ({ id, d: 5, h: '10:00', quien: 'ambos', txt, boleto_obligatorio: true, ...extra });
      E.plan = [p('r15a', 'R9 reserva externa', { reservado: 'EXT-1', reserva_externa: true }), p('r15b', 'R9 entrada gratis', { reservado: 'G-1', costo_eur: 0 }), p('r15c', 'R9 reservada sin pagar', { reservado: 'C-1', costo_eur: 40 }),
        p('r15d', 'R9 pago parcial', { reservado: 'P-1', costo_eur: 40 }), p('r15e', 'R9 cancelada', { reservado: null, estado: 'cancelado', costo_eur: 40 })];
      E.pagos = [{ id: 'pg15d', monto: 15, moneda: 'EUR', pagado_por: 'osv', reparto: 'mitad', plan_id: 'r15d', comercio: 'R9 pago parcial' }]; window.__it27.pintar(); })()""")
    P.sub(pg, 'reservas'); rv = P.texto(pg, '#t-mas')
    chk('T15', 'Reservas: cada fila separa «reserva» de «pago» (dos estados distintos)', bool(re.search(r'(pagad|paid|sin pagar|unpaid|parcial|partial)', rv, re.I)) and bool(re.search(r'(reservad|booked)', rv, re.I)), rv[:400].replace('\n', ' | '))
    chk('T15', 'Reservas: el pago parcial (15 de 40) se ve como parcial, no como pagado ni como impago', bool(re.search(r'parcial|partial|15', rv, re.I)), rv[:400].replace('\n', ' | '))
    chk('T15', 'Reservas: la reserva cancelada no cuenta como pendiente ni como reservada', not re.search(r'R9 cancelada[^\n]*\n[^\n]*(Por reservar|Reservada)', rv), rv[:400].replace('\n', ' | '))
    chk('T15', 'Reservas: la reserva gratis (0 €) no se presenta como impaga', not re.search(r'R9 entrada gratis[^\n]*\n[^\n]*(sin pagar|impag|unpaid)', rv, re.I), '')
    P.sub(pg, 'docs'); dc = P.texto(pg, '#t-mas')
    chk('T15', 'Docs: indica documento obsoleto cuando la reserva cambió o se canceló', bool(re.search(r'obsolet|outdated|ya no vale|cancelad', dc, re.I)), dc[:200].replace('\n', ' '))
    chk('T15', 'sin errores de consola', not errs, errs[:3]); c.close()

    # ================= T03 / T08: Stays sin precio ficticio; tarifas con vigencia =================
    chk('T03', 'Stays: la app lee la marca «sandbox» de la búsqueda y rotula/oculta los importes (nunca precio de sandbox sin etiqueta)', bool(re.search(r'\.sandbox|sandbox\s*[:=?]', APP)) or bool(re.search(r"sandbox", open(os.path.join(RAIZ, 'web/hoteles_eval_ui.js'), encoding='utf-8').read())), 'supabase/functions/hoteles responde sandbox:true siempre, pero web/ no lee ese campo: un precio de sandbox saldría igual que uno real')
    c, pg, errs = P.abrir(b, BASE, 'F01')
    P.sub(pg, 'stays'); s = P.texto(pg, '#t-mas')
    chk('T03', 'Stays sin tarifa real: ningún importe en euros ni «disponible» afirmado', not re.search(r'\d\s*€|€\s*\d|disponib', s), s[:200].replace('\n', ' '))
    enl = pg.evaluate("[...document.querySelectorAll('#t-mas a[href]')].map(a => a.href)")
    chk('T03', 'Stays: los enlaces externos no traen un precio ni una disponibilidad en la URL', not any(re.search(r'price|precio|total=|disponib', x, re.I) for x in enl), enl)
    P.dia(pg, 17); P.sub(pg, 'moverse'); mv = P.texto(pg, '#t-mas')
    i = mv.find('Tarifa 1.50'); alrededor = mv[max(0, i - 100): i + 220] if i >= 0 else ''
    chk('T08', 'Moverse Venecia: la tarifa de €1.50 dice que NO es para turistas (solo Venezia Unica)', i >= 0 and bool(re.search(r'turista|tourist|resident|Venezia Unica', alrededor)), repr(alrededor))
    chk('T08', 'Moverse: cada tarifa lleva su vigencia (desde/hasta o «vigente»), no solo la fecha de revisión', bool(re.search(r'vigente|vigencia|válid|valid until|valid from', mv, re.I)), 'solo dice «Revisado 9 dic 2026» (fecha de consulta, no vigencia)')
    chk('T08', 'Moverse: una tarifa sin fuente oficial se marca «No oficial»', 'No oficial' in mv, '')
    chk('T08', 'Moverse: avisa que las tarifas no son precios en vivo', 'no son precios en vivo' in mv, '')
    chk('T08', 'sin errores de consola', not errs, errs[:3]); c.close()

    # ================= T12 (interfaz): idioma y fecha explícita =================
    c, pg, errs = P.abrir(b, BASE, 'F01', idioma='es')
    P.dia(pg, 11)
    cab = pg.evaluate("document.querySelector('#dia')?.innerText.slice(0, 300) || ''")
    chk('T12', 'Day con el día 11 elegido muestra «11 de mayo» (fecha explícita del día seleccionado)', bool(re.search(r'11 de mayo', pg.evaluate("document.body.innerText"))), cab[:120])
    chk('T12', 'la interfaz en español no mezcla inglés en el hub (sin «Find hotel», «Your turn»)', not re.search(r'Find hotel|Your turn|Already booked', hub(pg)), '')
    c.close()

    # ================= T34: accesibilidad básica =================
    for ancho, alto, nom in [(360, 740, 'móvil 360'), (390, 844, 'móvil 390'), (1280, 800, 'escritorio 1280')]:
        c, pg, errs = P.abrir(b, BASE, 'F01+F03', ancho=ancho, alto=alto)
        sin_nombre = []; desb = []
        for t in ['dia', 'falta', 'comer', 'gastos', 'mas']:
            P.tab(pg, t)
            # [árbitro] «Visible» = con caja y fuera de un <details> cerrado (el contenido de un details cerrado tiene innerText vacío aunque el botón tenga su texto: eso daba falsos
            # positivos en «Buscar hotel», «Ya reservé» y «Compra oficial» plegados). El nombre accesible se toma de textContent, aria-label, title, label, aria-labelledby o alt de una imagen hija.
            sin_nombre += pg.evaluate("(() => [...document.querySelectorAll('#app button, #app input, #app select, #app textarea, #app a[href]')].filter(e => e.getClientRects().length > 0 && !e.closest('details:not([open])') && !(e.getAttribute('aria-label') || e.getAttribute('title') || e.textContent?.trim() || (e.labels && e.labels.length) || e.getAttribute('aria-labelledby') || e.querySelector('img[alt]:not([alt=\"\"])') || e.type === 'hidden' || e.placeholder)).map(e => e.tagName + '.' + e.className + ' ' + e.outerHTML.slice(0, 90)).slice(0, 4))()")
            if pg.evaluate("document.documentElement.scrollWidth > innerWidth + 1"): desb.append(t)
        chk('T34', f'{nom}: todo control visible tiene nombre accesible (texto, aria-label, label o title)', not sin_nombre, sin_nombre[:5])
        chk('T34', f'{nom}: sin desbordes horizontales en las cinco pestañas', not desb, desb)
        pg.keyboard.press('Tab'); pg.keyboard.press('Tab'); pg.wait_for_timeout(150)
        foco = pg.evaluate("(() => { const e = document.activeElement; if (!e || e === document.body) return null; const s = getComputedStyle(e); return { tag: e.tagName, outline: s.outlineStyle + ' ' + s.outlineWidth, sombra: s.boxShadow }; })()")
        chk('T34', f'{nom}: el foco del teclado es visible (contorno o sombra) en el primer control', bool(foco) and (('none' not in foco['outline'] and not foco['outline'].endswith(' 0px')) or foco['sombra'] != 'none'), foco)
        peq = pg.evaluate("(() => { P = ['dia','falta','comer','gastos','mas']; return [...document.querySelectorAll('#tabs [data-t]')].filter(e => { const r = e.getBoundingClientRect(); return r.width < 40 || r.height < 40; }).length; })()")
        chk('T34', f'{nom}: las pestañas son objetivos táctiles de al menos 40 px', peq == 0, peq)
        chk('T34', f'{nom}: sin errores de consola', not errs, errs[:3]); c.close()
    # idioma, estados vacíos y sin conexión
    c, pg, errs = P.abrir(b, BASE, 'F01', idioma='en')
    ht = hub(pg)
    chk('T34', 'inglés: el hub no mezcla español (sin «ciudades con hotel»)', not re.search(r'ciudades con hotel|traslados con boleto', ht), ht[:200])
    antes_off = pg.evaluate("document.body.innerText"); c.set_offline(True); pg.evaluate("window.dispatchEvent(new Event('offline'))"); pg.wait_for_timeout(800)
    off = pg.evaluate("document.body.innerText"); pat = r'offline|sin conexión|sin señal|no signal|last saved'
    chk('T34', 'sin conexión: la app lo dice con un indicador visible (Offline / último dato guardado)', bool(re.search(pat, off, re.I)) and not re.search(pat, antes_off, re.I), 'el estado sin conexión no se ve en la interfaz de la demo (la demo no usa red)')
    c.close()

    # ================= efecto de mutación: un voto con acuerdos vigentes llega a Day y Eat =================
    c, pg, errs = P.abrir(b, BASE, 'F01+F02')
    pg.evaluate("""(() => { const E = window.__it27.E; E.acuerdos = E.acuerdos.map(a => ({ ...a, osv: true, lau: true })); E.slots = E.slots.map(s => s.id === 'r9-d3-cena' ? s : s); const sid = 'r9-d3-cena';
      E.slots = [{ id: sid, d: 3, momento: 'cena', h: '20:30', ancla: true, estado: 'abierto' }, ...E.slots.filter(s => s.id !== sid)]; E.candidatas = [{ slot_id: sid, lugar_id: 'arm' }, ...E.candidatas.filter(c => c.slot_id !== sid)];
      E.votos = [{ slot_id: sid, lugar_id: 'arm', rol: 'osv', valor: 'si' }, { slot_id: sid, lugar_id: 'arm', rol: 'lau', valor: 'si' }]; E.votos_enviados = [{ slot_id: sid, rol: 'osv' }, { slot_id: sid, rol: 'lau' }]; window.__it27.pintar(); })()""")
    P.dia(pg, 3); dt = P.texto(pg, '#dia'); P.tab(pg, 'comer'); ct = P.texto(pg, '#t-comer'); td = todo(pg)
    chk('T22', 'voto con acuerdos vigentes (5/5) y los dos ♥ a Armando: Day del día 3 muestra la cena acordada', bool(re.search(r'acordad|agreed|Armando', dt)), dt[:200].replace('\n', ' '))
    chk('T22', 'el mismo voto llega a Eat: Armando sale como acordado/elegido para la cena', bool(re.search(r'acordad|agreed|elegid|chosen', ct, re.I)), ct[:200].replace('\n', ' '))
    chk('T22', 'el mismo voto llega a To do: Armando sale como acordado (falta confirmar o reservar), ya no como cena por votar', re.search(r'Armando[^\n]*(acordad|falta confirmar|falta reservar)', td) is not None, re.findall(r'Cenas por votar[^\n]*', td))
    chk('T22', 'voto: sin errores de consola', not errs, errs[:3]); c.close()

    # ================= T34 (entrada): la pantalla de acceso (#entrar) también se mide =================
    # [árbitro] Propuesta de m_seguridad_cuenta aceptada: la suite solo miraba #app. Sin sesión (sin ?demo) la app muestra #entrar; se mide lo mismo que en #app.
    for ancho, alto, nom in [(360, 740, 'móvil 360'), (1280, 800, 'escritorio 1280')]:
        c = b.new_context(viewport={'width': ancho, 'height': alto}, service_workers='block'); c.add_init_script("localStorage['it27-idioma']='es'")
        pg = c.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:160])); pg.route(re.compile(r'https://(?!localhost).*'), lambda r: r.abort())
        pg.goto(f'{BASE}/web/'); pg.wait_for_selector('#entrar:not([hidden])', timeout=45000); pg.wait_for_timeout(500)
        sin_n = pg.evaluate("(() => [...document.querySelectorAll('#entrar button, #entrar input, #entrar select, #entrar a[href]')].filter(e => e.getClientRects().length > 0 && !(e.getAttribute('aria-label') || e.getAttribute('title') || e.textContent?.trim() || (e.labels && e.labels.length) || e.getAttribute('aria-labelledby') || e.type === 'hidden')).map(e => e.tagName + '#' + e.id))()")
        chk('T34', f'entrada {nom}: todo control visible tiene nombre accesible', not sin_n, sin_n)
        chk('T34', f'entrada {nom}: sin desbordes horizontales', pg.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), '')
        chk('T34', f'entrada {nom}: el estado de error/ayuda se anuncia (role=status o alert con aria-live)', pg.evaluate("!!document.querySelector('#m-entrar[role=status][aria-live], #m-entrar[role=alert]')"), '')
        chk('T34', f'entrada {nom}: sin errores de consola', not errs, errs[:3]); c.close()

    # ================= T26: documento local por cuenta y dispositivo (gancho window.__it27.boletoDemo) =================
    # [árbitro] El archivo se siembra con el gancho de la demo (guarda en el IndexedDB real de ESTE navegador con la cuenta de la demo). Un contexto nuevo = otro dispositivo.
    ORIG = 'r9-bor'
    def estado(pg_, rid):
        P.sub(pg_, 'docs'); pg_.wait_for_timeout(500)
        return pg_.evaluate("(id) => ({ ok: !!document.querySelector('.bol-item[data-reserva=\"' + id + '\"] .bol-ok'), no: !!document.querySelector('.bol-item[data-reserva=\"' + id + '\"] .bol-no'), abrir: !!document.querySelector('.bol-item[data-reserva=\"' + id + '\"] [data-bol-abrir]') })", rid)
    cA, pgA, errsA = P.abrir(b, BASE, 'F01+F03')
    pgA.evaluate("window.__it27.boletoDemo('r9-bor', 'R9 boleto sintético', 5)"); eA = estado(pgA, ORIG)
    chk('T26', 'F05 dispositivo A: el archivo sintético queda «guardado en este teléfono» y se puede abrir', eA['ok'] and eA['abrir'] and not eA['no'], eA)
    cA.set_offline(True); eAo = estado(pgA, ORIG)
    pgA.click(f'.bol-item[data-reserva="{ORIG}"] [data-bol-abrir]'); pgA.wait_for_timeout(500)
    visor = pgA.evaluate("document.querySelector('.bol-visor img')?.src.startsWith('blob:') || false"); pgA.keyboard.press('Escape')
    chk('T26', 'modo avión en A: el archivo sigue guardado y se abre sin red (visor con imagen local)', eAo['ok'] and eAo['abrir'] and visor, (eAo, visor))
    cA.set_offline(False); pgA.reload(); pgA.wait_for_selector('#app:not([hidden])', timeout=45000); pgA.wait_for_timeout(900); eAr = estado(pgA, ORIG)
    chk('T26', 'reinicio de A (recarga completa): el archivo sigue ahí', eAr['ok'] and eAr['abrir'], eAr)
    cB, pgB, errsB = P.abrir(b, BASE, 'F01+F03'); eB = estado(pgB, ORIG)
    chk('T26', 'dispositivo B (otro almacenamiento): NO afirma que el archivo esté disponible; dice «no guardado aquí»', not eB['ok'] and not eB['abrir'] and eB['no'], eB)
    pgA.goto(f'{BASE}/web/?demo&yo=lau'); pgA.wait_for_selector('#app:not([hidden])', timeout=45000); pgA.wait_for_timeout(900); eL = estado(pgA, ORIG)
    chk('T26', 'otra cuenta (Mia) en el mismo teléfono: el archivo de Teo no se le ofrece ni se afirma como guardado', not eL['ok'] and not eL['abrir'], eL)
    pgA.goto(f'{BASE}/web/?demo'); pgA.wait_for_selector('#app:not([hidden])', timeout=45000); pgA.wait_for_timeout(900); eV = estado(pgA, ORIG)
    chk('T26', 'al volver la primera cuenta el archivo sigue guardado (cambiar de cuenta no borra nada)', eV['ok'] and eV['abrir'], eV)
    chk('T26', 'sin errores de consola en A ni en B', not errsA and not errsB, (errsA + errsB)[:3]); cA.close(); cB.close()
    bloqueada('T26', 'cierre de sesión real y tercero C (cuenta no miembro) sobre el archivo local', 'la demo no tiene sesión de Supabase: el rechazo de C a los datos del viaje se prueba en la base local (prueba_r9_base_local.py, sin correr aquí)')
    b.close()

# ---- lo que la demo no puede probar ----
bloqueada('T25', 'restaurar dos veces no duplica; dos registros iguales con identidades distintas; retención 30 días', 'la demo no tiene historial ni «restaurar» (la pantalla Actividad dice «Carga cuando tengas señal»): se prueba con la base local en prueba_r9_base_local.py')
fin()
