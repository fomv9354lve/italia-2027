#!/usr/bin/env python3
"""Ola 4 · b_comer. Deriva, SOLO de horario.texto y dias_cerrado ya escritos, los cierres parciales por servicio
(horario.cierres_servicio) y clasifica pecera.base (carta | foto | resena | llamada | inferido) en
datos/comida_verificada_{norte,sur}.json, y genera datos/aplicar/5_comer.sql.
Uso: python3 scripts/derivar_cierres_comer.py [--tabla]   (idempotente; --tabla imprime la tabla de revision en Markdown)
Dias: 0=domingo ... 6=sabado. servicio: almuerzo | cena.
Lo que no esta en CIERRES se queda con cierres_servicio = [] (sin cierre parcial conocido)."""
import json, sys, os
RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
A, C = 'almuerzo', 'cena'
def al(*d): return [{'dia': x, 'servicio': A} for x in d]
def ce(*d): return [{'dia': x, 'servicio': C} for x in d]
# id -> (cierres, nota). La frase de origen se toma del propio horario.texto.
CIERRES = {
 'il-latini': (al(2, 3, 4, 5), 'mar-vie solo cena'),
 'zeb': (ce(0, 3), 'miercoles y domingo sin cena'),
 'osteria-dei-rossi': (ce(0), 'cena lun-sab (deducido del rango: domingo sin cena)'),
 'vino-vero': (al(1), 'lunes desde las 17:00/18:00 (deducido: sin almuerzo el lunes)'),
 'osteria-il-grattacielo-siena': (ce(0), 'domingo solo almuerzo'),
 'arm-pantheon': (ce(6), 'sab noche cerrado'),
 'grappolo-oro': (al(3), 'miercoles cerrado al mediodia'),
 'seu-pizza': (al(1, 3, 4, 5), 'solo cena entre semana (martes ya es cierre de dia completo en dias_cerrado)'),
 'pennestri': (al(2, 3, 4), 'mar-jue solo cena'),
 'domenico-1968': (ce(0), 'domingo solo almuerzo'),
 'trattoria-monti': (ce(0), 'domingo solo almuerzo'),
 'mattonella': (ce(0), 'domingo solo almuerzo (OSM 2023)'),
 'cosmo-pompei': (al(1, 2, 4), 'lun-jue solo cena (miercoles ya es dia completo)'),
}
AMBIGUO = {
 'cibreo-trattoria': 'fuentes en conflicto (domingo y lunes)', 'papei': 'horario en conflicto, sin dia de cierre verificado',
 'aziende-agricole': 'fuentes en conflicto (domingo)', 'da-riccardo': 'sitio oficial vs OSM (solo jue-dom)',
 'adriatico-mar': 'lunes en conflicto', 'ae-bricoe': 'miercoles cerrado solo segun el portal; otra fuente dice todos los dias',
 'vinaio-san-gimignano': 'dato dudoso (la propia ficha lo dice)', 'il-dragoncello-siena': 'miercoles «no listado (probable cerrado)»',
 'supplizio': 'lunes en duda (OSM vs Zero.eu)', 'colline-emiliane': 'OSM abre el domingo al mediodia', 'gesu-vecchio': 'dos locales (civico 26 y 4) con cierres distintos',
 'bettola-gusto': 'domingo no aparece; «probable, no seguro»', 'il-principe': 'domingo: dos fuentes con horas distintas', 'cantinone-gia-schiavi': 'cierra 20:30: no dice a que servicio corresponde',
 'concettina': 'el horario oficial parece de plantilla',
}
# pecera.base: 'evidencia' en origen = solo carta (ninguna ficha cita foto, resena ni llamada que muestre el local).
# base 'formato': el propio campo pecera.evidencia describe el formato del local (para llevar, mostrador, tienda), que hace la pecera improbable.
# 'tipo_local' (100 % vegetariano/vegano) NO se asigna a nadie: ningun restaurante se describe asi en sus campos (La Zucca y Ae Bricoe solo destacan lo vegetariano).
FORMATO = {
 'supplizio': 'local de supplì para llevar',
 'di-matteo': 'pizzería y friggitoria de mostrador',
 'vinaio-san-gimignano': 'tienda de panini y embutidos',
 'cantinone-gia-schiavi': 'tienda de vinos con barra de crostini, sin mesas; todo frío o curado',
}
BASE_ESPECIAL = {'bettola-gusto': ('inferido', 'valor «desconocido»: ninguna fuente describe el local; la carta no lo resuelve')}
def clasifica(r):
    p = r['pecera']; b = p['base']
    if r['id'] in BASE_ESPECIAL: return BASE_ESPECIAL[r['id']][0]
    if r['id'] in FORMATO: return 'formato'
    return 'carta' if b == 'evidencia' else b
def main():
    filas = []
    ORIG = {}
    o = os.environ.get('DATOS_ORIGINALES')
    if o:
        for z in ('norte', 'sur'): ORIG.update({r['id']: r['pecera']['base'] for r in json.load(open(os.path.join(o, f'comida_verificada_{z}.json'), encoding='utf-8'))})
    for z in ('norte', 'sur'):
        ruta = os.path.join(RAIZ, 'datos', f'comida_verificada_{z}.json')
        d = json.load(open(ruta, encoding='utf-8'))
        for r in d:
            h = r['horario']; h['cierres_servicio'] = CIERRES.get(r['id'], ([], ''))[0]
            antes = ORIG.get(r['id'], r['pecera']['base']); r['pecera']['base'] = clasifica(r) if antes in ('evidencia', 'inferido', 'formato') else antes
            filas.append((r, antes))
        open(ruta, 'w', encoding='utf-8').write(json.dumps(d, ensure_ascii=False, indent=1) + '\n')
    ids = [r['id'] for r, _ in filas]
    assert len(ids) == 51 and len(set(ids)) == 51
    q = lambda s: "'" + s.replace("'", "''") + "'"
    cj = lambda c: q(json.dumps(c, ensure_ascii=False, separators=(',', ':'))) + '::jsonb'
    vh = ',\n  '.join(f"({q(r['id'])}, {cj(r['horario']['cierres_servicio'])})" for r, _ in filas)
    vp = ',\n  '.join(f"({q(r['id'])}, {q(r['pecera']['base'])})" for r, _ in filas)
    carta = [r['id'] for r, _ in filas if r['pecera']['base'] == 'carta']
    idlist = ','.join(q(i) for i in ids)
    nparc = sum(1 for r, _ in filas if r['horario']['cierres_servicio'])
    sql = f"""-- Ola 4 · b_comer (10-dic-2026). Cierres parciales por servicio y tipo de evidencia de la pecera, en los 51 restaurantes verificados.
-- Solo toca evidencias.valor (campos horario y alerta:pecera) y lugares.tanque; no borra nada. Idempotente: se puede aplicar dos veces.
-- Origen: datos/comida_verificada_{{norte,sur}}.json (generado con scripts/derivar_cierres_comer.py, sin investigar nada nuevo). No se aplicó a ninguna base.
begin;
-- 1. horario.cierres_servicio: [{{"dia":0-6 (0=domingo),"servicio":"almuerzo"|"cena"}}]; [] = sin cierre parcial conocido.
update public.evidencias e set valor = e.valor || jsonb_build_object('cierres_servicio', v.c)
from (values
  {vh}
) as v(id, c)
where e.lugar_id = v.id and e.campo = 'horario' and coalesce(e.valor->>'tipo', '') <> 'cita';
-- 2. alerta:pecera.base: carta | foto | resena | llamada | inferido. «evidencia» (antes: solo carta) pasa a «carta».
update public.evidencias e set valor = e.valor || jsonb_build_object('base', v.b)
from (values
  {vp}
) as v(id, b)
where e.lugar_id = v.id and e.campo = 'alerta:pecera' and coalesce(e.valor->>'tipo', '') <> 'cita';
-- 3. lugares.tanque = false afirmaba «sin pecera con evidencia»; con solo carta no se sabe: queda sin dato.
update public.lugares set tanque = null where tanque = false and id = any (array[{','.join(q(i) for i in carta)}]);
do $$ begin
  if (select count(*) from public.evidencias where campo = 'horario' and valor ? 'cierres_servicio' and lugar_id = any (array[{idlist}])) < 51 then raise exception 'faltan cierres_servicio en horario (se esperaban 51)'; end if;
  if (select count(*) from public.evidencias where campo = 'horario' and jsonb_array_length(valor->'cierres_servicio') > 0 and lugar_id = any (array[{idlist}])) <> {nparc} then raise exception 'no coinciden los {nparc} restaurantes con cierre parcial'; end if;
  if (select count(*) from public.evidencias where campo = 'alerta:pecera' and valor->>'base' in ('carta','foto','resena','llamada','inferido','formato','tipo_local') and lugar_id = any (array[{idlist}])) < 51 then raise exception 'pecera.base sin clasificar'; end if;
  if exists (select 1 from public.evidencias where campo = 'alerta:pecera' and valor->>'base' = 'evidencia' and lugar_id = any (array[{idlist}])) then raise exception 'quedan bases «evidencia» sin clasificar'; end if;
end $$;
commit;
"""
    open(os.path.join(RAIZ, 'datos', 'aplicar', '5_comer.sql'), 'w', encoding='utf-8').write(sql)
    if '--tabla' in sys.argv:
        D = ['dom', 'lun', 'mar', 'mie', 'jue', 'vie', 'sab']
        print('| Restaurante | dias_cerrado | cierres_servicio | frase de origen | nota |\n|---|---|---|---|---|')
        for r, _ in filas:
            h = r['horario']; c = ', '.join(f"{D[x['dia']]} {x['servicio']}" for x in h['cierres_servicio']) or '(ninguno)'
            nota = CIERRES.get(r['id'], ('', ''))[1] or ('TEXTO AMBIGUO: ' + AMBIGUO[r['id']] if r['id'] in AMBIGUO else '')
            print(f"| {r['id']} | {','.join(D[x] for x in h['dias_cerrado']) or '-'} | {c} | {h['texto'].replace('|', '/')} | {nota} |")
        NIV = {'local': 'confirmada (local)', 'tipo_local': 'confirmada (cocina vegetariana)', 'carta': 'sin confirmar, carta', 'formato': 'sin confirmar, improbable por formato', 'inferido': 'sin confirmar a secas', 'desconocido': 'sin dato'}
        def nivel(r):
            p = r['pecera']; b = p['base']
            return 'sin dato' if p['valor'] != 'no' else NIV['local' if b in ('foto', 'resena', 'llamada') else b if b in NIV else 'inferido']
        con = {'sin matiz': 0, 'con matiz': 0, 'no': 0}; antes_n = 0
        for r, ant in filas:
            p = r['pecera']; plat = bool(r.get('plato_lau') and r.get('plato_osv'))
            antes_n += plat and p['valor'] == 'no' and ant == 'evidencia'
            n = nivel(r); con['sin matiz' if plat and n.startswith('confirmada') else 'con matiz' if plat and n in ('sin confirmar, carta', 'sin confirmar, improbable por formato') else 'no'] += 1
        print('\nConteo «sirve para los dos»: antes (base evidencia = con evidencia) sin matiz =', antes_n, '| ahora', con)
        print('\n| Restaurante | nivel de pecera | frase de sus datos |\n|---|---|---|')
        for r, _ in filas: print(f"| {r['id']} | {nivel(r)} | {r['pecera']['evidencia'].replace('|', '/')} |")
        print('\n| Restaurante | valor | base antes | base ahora | por que |\n|---|---|---|---|---|')
        for r, antes in filas:
            p = r['pecera']; por = BASE_ESPECIAL.get(r['id'], ('', ''))[1] or ('formato: «' + FORMATO[r['id']] + '» (campo pecera.evidencia)' if r['id'] in FORMATO else None) or ('solo carta oficial/documental; sin foto de sala, resena del local ni llamada' if p['base'] == 'carta' else 'ya decia inferido')
            print(f"| {r['id']} | {p['valor']} | {antes} | {p['base']} | {por} |")
main()
