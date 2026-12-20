import json,sys
# v53 (COMER-01): pasa a `horario` solo lo que la nota ya decía; las 15 marcadas True se comprobaron en fuente el 2026-12-12.
# Uso: python3 scripts/aplicar_horarios_recos_v53.py datos/recomendaciones.json   (y luego: node scripts/cargar_recos.mjs)
ruta=sys.argv[1]
d=json.load(open(ruta,encoding='utf8'))
F='2026-12-12'
# id: (es, en, estado, url fuente o None, comprobada(15))
H={
'museo-cristallo-colle':("Mar, jue, vie, sáb, dom 14:00-19:00","Tue, Thu, Fri, Sat, Sun 14:00-19:00",'conflicto',None,True),
'pompeya':("9:00-19:00, última entrada 17:30 (abr-oct)","9:00-19:00, last entry 17:30 (Apr-Oct)",'confirmado','https://pompeiisites.org/en/visiting-info/timetables-and-tickets/',True),
'mann-napoli':("9:00-19:30 (última entrada 18:30)","9:00-19:30 (last entry 18:30)",'confirmado','https://www.museoarcheologiconapoli.it/en/timetables-and-fares/',True),
'cappella-sansevero':("9:00-19:00 (última entrada 30 min antes del cierre)","9:00-19:00 (last entry 30 min before closing)",'confirmado','https://www.museosansevero.it/en/plan-your-visit/opening-hours-fees',True),
'cimitero-fontanelle':("10:00-18:00 (última entrada 17:15)","10:00-18:00 (last entry 17:15)",'confirmado','https://www.cimiterodellefontanelle.it',True),
'purgatorio-ad-arco':("Lun-sáb 10:00-17:00 (última entrada 16:15); dom 10:00-14:00 (última entrada 13:15)","Mon-Sat 10:00-17:00 (last entry 16:15); Sun 10:00-14:00 (last entry 13:15)",'confirmado','https://www.purgatorioadarco.it',True),
'la-specola':("Mar-dom 9:00-17:00 (última entrada 16:00)","Tue-Sun 9:00-17:00 (last entry 16:00)",'confirmado','https://www.sma.unifi.it/vp-245-la-specola.html',True),
'museo-galileo':("Lun, mié-dom 9:30-18:00; mar 9:30-13:00","Mon, Wed-Sun 9:30-18:00; Tue 9:30-13:00",'confirmado','https://museogalileo.it/en/visit/hours-prices.html',True),
'palazzo-pubblico-siena':("10:00-19:00 (última entrada 18:15)","10:00-19:00 (last entry 18:15)",'conflicto','https://www.italia.it/it/toscana/siena/luoghi-della-cultura/museo-civico-siena',True),
'querini-stampalia':("Mar-dom 10:00-18:00 (taquilla hasta 17:30)","Tue-Sun 10:00-18:00 (ticket office until 17:30)",'confirmado','https://querinistampalia.org/en',True),
'peggy-guggenheim':("10:00-18:00 (taquilla hasta 17:00)","10:00-18:00 (ticket office until 17:00)",'confirmado','https://www.guggenheim-venice.it/en/visit/',True),
'basilica-san-marco':("Lun-sáb 9:30-17:15; dom 14:00-17:15","Mon-Sat 9:30-17:15; Sun 14:00-17:15",'por_confirmar','https://www.basilicasanmarco.it',True),
'duomo-siena':("10:00-19:00 (última entrada 30 min antes del cierre); domingos y festivos, la catedral solo de 13:30 a 18:00","10:00-19:00 (last entry 30 min before closing); Sundays and holidays, the cathedral only from 13:30 to 18:00",'confirmado','https://operaduomo.siena.it/en/',True),
'negozio-olivetti':("Mar-dom 10:00-18:30 (última entrada 18:00)","Tue-Sun 10:00-18:30 (last entry 18:00)",'confirmado','https://fondoambiente.it/luoghi/negozio-olivetti/visita',True),
'giardino-bardini':("10:00-18:00 (otras fuentes dicen hasta las 19:30)","10:00-18:00 (other sources say until 19:30)",'conflicto','https://www.feelflorence.it/sites/default/files/2026-06/Orario%20musei.pdf',True),
# solo lo que la nota ya dice, sin comprobar en fuente oficial
'basilica-torcello':("10:30-17:30 (aproximado, en temporada)","10:30-17:30 (approximate, in season)",'por_confirmar',None,False),
'palazzo-spagnuolo':("9:00-19:00 (portón, aproximado)","9:00-19:00 (main gate, approximate)",'por_confirmar',None,False),
'ateliergk':("Lun-sáb 10:30-13:00 y 16:30-19:00","Mon-Sat 10:30-13:00 and 16:30-19:00",'por_confirmar',None,False),
'galleria-continua':("Lun-vie 10:00-13:00 y 14:00-18:00; sáb-dom 10:00-13:00 y 14:00-19:00","Mon-Fri 10:00-13:00 and 14:00-18:00; Sat-Sun 10:00-13:00 and 14:00-19:00",'por_confirmar',None,False),
'le-murate-mad':("Mar-sáb 14:30-19:30 (exposiciones)","Tue-Sat 14:30-19:30 (exhibitions)",'por_confirmar',None,False),
'laguna-libre':("Lun-mié 17:00-23:30; jue-vie 17:00-24:00; sáb 11:30-24:00; dom 11:30-23:30","Mon-Wed 17:00-23:30; Thu-Fri 17:00-24:00; Sat 11:30-24:00; Sun 11:30-23:30",'por_confirmar',None,False),
'fallani-venezia':("Lun-sáb 9:00-12:30 y 15:00-18:30","Mon-Sat 9:00-12:30 and 15:00-18:30",'por_confirmar',None,False),
'mercato-produttori-lizza-viernes':("Vie 8:00-13:00 (aproximado)","Fri 8:00-13:00 (approximate)",'por_confirmar',None,False),
'mercato-via-garibaldi':("7:00-14:00 (según el listado del Comune; los días no se indican)","7:00-14:00 (per the Comune listing; the days are not given)",'por_confirmar',None,False),
'todo-modo-firenze':("Lun-sáb 10:00-19:30; dom 10:00-19:00","Mon-Sat 10:00-19:30; Sun 10:00-19:00",'conflicto',None,False),
'sparwasser-pigneto':("Diario 19:00-02:00 (según Zero)","Daily 19:00-02:00 (per Zero)",'por_confirmar',None,False),
}
n=0
for r in d:
    if r['id'] in H:
        es,en,est,url,comp=H[r['id']]
        if r.get('horario'): continue  # idempotente: no pisa un horario que ya esté
        # insertar tras 'cierra_txt'/'dias_cerrado': orden estable al final de las claves de horario
        r['horario']={'en':en,'es':es}
        r['horario_estado']=est
        if url: r['horario_fuente']=url
        if comp: r['horario_fecha']=F
        n+=1
    if r['id']=='museo-cristallo-colle':
        r['por_que']={'en':r['por_que']['en'].replace('Reopened and verified','Reopened (per the card note)'),'es':r['por_que']['es'].replace('Reabierto y verificado','Reabierto (según la nota de la ficha)')}
open(ruta,'w',encoding='utf8').write(json.dumps(d,ensure_ascii=False,indent=1))
print(n,'horarios nuevos; con horario:',sum(1 for r in d if r.get('horario')))
