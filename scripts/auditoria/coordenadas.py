#!/usr/bin/env python3
"""Auditoría de coordenadas (LED-038, LED-201): mide cada lugar contra el centro de su ciudad y contra su dirección.

Qué revisa, para cada lugar, punto del plan, hotel y recomendación que traiga lat/lng:
  1. Que las coordenadas existan, sean números y caigan dentro de Italia (y no estén cambiadas lat/lng ni en 0,0).
  2. Distancia al centro de la ciudad que dice tener (ciudades distintas a la suya = «ciudad_lejana»).
  3. Ciudad más cercana por coordenadas frente a la ciudad escrita (si no coinciden: «otra_ciudad»).
  4. Si trae dirección: que el CAP o el nombre de ciudad de la dirección coincidan con la ciudad de las coordenadas.
  5. Puntos del plan con lugar_id: que sus coordenadas no se separen del lugar al que apuntan (LED-201).
  6. Dos lugares con nombre distinto y las mismas coordenadas exactas.

No llama a ningún servicio: sin red no hay geocodificador, así que la dirección se contrasta por su CAP y su ciudad escrita,
no por una consulta. Los datos del viaje real viven detrás del login: esa corrida es del dueño (ver el comando al final).

Uso (demo):   python3 scripts/auditoria/coordenadas.py
Uso (viaje real, con volcados JSON propios):   python3 scripts/auditoria/coordenadas.py --datos RUTA1.json RUTA2.json
              (el JSON puede traer las llaves lugares, plan, hoteles y recomendaciones, como web/muestra.js)
Códigos de salida: 0 sin nada por revisar, 1 con hallazgos por revisar, 2 error de uso.
"""
import argparse, json, math, os, re, sys

RAIZ = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
# Centro de cada ciudad (las mismas que usa app.js en COORD) y cuánto se tolera de distancia.
CENTROS = {'Roma': (41.9, 12.5), 'Nápoles': (40.85, 14.27), 'Pompeya': (40.75, 14.49), 'Florencia': (43.77, 11.25),
           'Siena': (43.32, 11.33), 'San Gimignano': (43.47, 11.04), 'Venecia': (45.44, 12.33)}
RADIO_KM = {'Roma': 14, 'Nápoles': 12, 'Pompeya': 6, 'Florencia': 9, 'Siena': 5, 'San Gimignano': 4, 'Venecia': 9}
ALIAS = {'rome': 'Roma', 'roma': 'Roma', 'naples': 'Nápoles', 'napoli': 'Nápoles', 'napoles': 'Nápoles', 'florence': 'Florencia', 'firenze': 'Florencia',
         'florencia': 'Florencia', 'siena': 'Siena', 'san gimignano': 'San Gimignano', 'venice': 'Venecia', 'venezia': 'Venecia', 'venecia': 'Venecia',
         'pompeii': 'Pompeya', 'pompei': 'Pompeya', 'pompeya': 'Pompeya'}
# Prefijos de CAP italianos por ciudad
CAP = dict([('00', 'Roma'), ('80', 'Nápoles'), ('50', 'Florencia'), ('53', 'Siena'), ('30', 'Venecia')])  # prefijos postales, no días del viaje
CAP_EXACTO = {'53037': 'San Gimignano', '80045': 'Pompeya'}
ITALIA = (35.4, 47.2, 6.5, 18.9)  # lat mín, lat máx, lng mín, lng máx


def km(a, b):
    r = math.pi / 180
    x = math.sin((b[0] - a[0]) * r / 2) ** 2 + math.cos(a[0] * r) * math.cos(b[0] * r) * math.sin((b[1] - a[1]) * r / 2) ** 2
    return 12742 * math.asin(math.sqrt(x))


def norm(t):
    import unicodedata
    return unicodedata.normalize('NFD', str(t or '').lower()).encode('ascii', 'ignore').decode()


def plegar(t):
    return re.sub(r'[^a-z0-9]+', ' ', norm(t).replace('h', '')).strip()  # «Pantheon» y «Panteón» quedan iguales


# Aeropuertos y estaciones lejos del centro son normales: se anotan como informativos, no como error.
LEJOS_ESPERADO = re.compile(r'aterriz|airport|aeropuerto|fiumicino|ciampino|capodichino|marco polo|peretola|aeroport', re.I)


def ciudad_canonica(c):
    n = norm(c)
    if not n:
        return None
    for k, v in ALIAS.items():
        if n.startswith(k[:4]) and (n == k or n.startswith(k)):
            return v
    for nombre in CENTROS:
        if norm(nombre).startswith(n[:4]):
            return nombre
    return None


def ciudad_de_direccion(dir_):
    d = str(dir_ or '')
    m = re.search(r'\b(\d{5})\b', d)
    if m:
        if m.group(1) in CAP_EXACTO:
            return CAP_EXACTO[m.group(1)]
        if m.group(1)[:2] in CAP:
            return CAP[m.group(1)[:2]]
    n = norm(d)
    for k, v in sorted(ALIAS.items(), key=lambda kv: -len(kv[0])):
        if re.search(r'\b' + re.escape(k) + r'\b', n):
            return v
    return None


def cargar_demo():
    t = open(os.path.join(RAIZ, 'web', 'muestra.js'), encoding='utf-8').read()
    return json.loads(t[t.index('{'):t.rindex('}') + 1])


def cargar_archivos(rutas):
    datos = {}
    for r in rutas:
        j = json.load(open(r, encoding='utf-8'))
        if isinstance(j, list):
            n = os.path.basename(r).lower()
            llave = 'recomendaciones' if 'reco' in n else 'hoteles' if 'hotel' in n else 'plan' if 'plan' in n else 'lugares'
            j = {llave: j}
        for k, v in j.items():
            if isinstance(v, list):
                datos.setdefault(k, []).extend(v)
            else:
                datos.setdefault(k, v)
    return datos


def numero(x):
    try:
        v = float(x)
        return v if math.isfinite(v) else None
    except (TypeError, ValueError):
        return None


def revisar(datos, ciudad_dia=None):
    """Devuelve una lista de hallazgos {codigo, tipo, id, nombre, detalle}."""
    H = []
    puntos = []  # (tipo, id, nombre, ciudad, lat, lng, direccion)
    for tipo, llave in (('lugar', 'lugares'), ('hotel', 'hoteles'), ('reco', 'recomendaciones')):
        for x in datos.get(llave, []) or []:
            if x.get('borrado'):
                continue
            puntos.append((tipo, x.get('id'), x.get('nombre'), x.get('ciudad'), x.get('lat'), x.get('lng'), x.get('direccion')))
    lugares = {x.get('id'): x for x in datos.get('lugares', []) or []}
    for p in datos.get('plan', []) or []:
        if p.get('borrado') or (p.get('lat') is None and p.get('lng') is None):
            continue
        ciudad = (ciudad_dia or {}).get(p.get('d'))
        puntos.append(('plan', p.get('id'), p.get('txt') or p.get('lugar'), ciudad, p.get('lat'), p.get('lng'), p.get('lugar')))

    def hallazgo(codigo, tipo, id_, nombre, detalle, nivel='revisar'):
        H.append({'codigo': codigo, 'tipo': tipo, 'id': id_, 'nombre': nombre, 'detalle': detalle, 'nivel': nivel})

    vistos = {}
    for tipo, id_, nombre, ciudad, lat, lng, direccion in puntos:
        la, lo = numero(lat), numero(lng)
        if la is None or lo is None:
            if tipo in ('lugar', 'hotel', 'reco'):
                hallazgo('sin_coordenadas', tipo, id_, nombre, 'no trae lat/lng: no sale en el mapa ni se puede medir')
            continue
        if la == 0 and lo == 0:
            hallazgo('cero_cero', tipo, id_, nombre, 'lat/lng 0,0 (dato vacío guardado como número)'); continue
        if not (ITALIA[0] <= la <= ITALIA[1] and ITALIA[2] <= lo <= ITALIA[3]):
            cambiado = ITALIA[0] <= lo <= ITALIA[1] and ITALIA[2] <= la <= ITALIA[3]
            hallazgo('fuera_de_italia', tipo, id_, nombre, f'({la}, {lo}) cae fuera de Italia' + ('; parecen lat y lng cambiadas' if cambiado else '')); continue
        c = ciudad_canonica(ciudad)
        cercana = min(CENTROS, key=lambda k: km((la, lo), CENTROS[k]))
        dc = km((la, lo), CENTROS[cercana])
        if c:
            d = km((la, lo), CENTROS[c])
            if d > RADIO_KM[c]:
                esperado = bool(LEJOS_ESPERADO.search(str(nombre or '')))
                hallazgo('ciudad_lejana', tipo, id_, nombre, f'a {d:.1f} km del centro de {c} (tolerancia {RADIO_KM[c]} km)' + (f'; queda más cerca de {cercana} ({dc:.1f} km)' if cercana != c else '') + ('; es un aeropuerto, se espera lejos' if esperado else ''), 'info' if esperado else 'revisar')
            elif cercana != c and dc < d and dc <= RADIO_KM[cercana]:
                hallazgo('otra_ciudad', tipo, id_, nombre, f'dice {c} pero las coordenadas caen dentro de {cercana} ({dc:.1f} km de su centro)')
        elif ciudad:
            hallazgo('ciudad_desconocida', tipo, id_, nombre, f'la ciudad «{ciudad}» no está en la lista de centros del script')
        cd = ciudad_de_direccion(direccion) if tipo != 'plan' else None
        if cd and dc <= RADIO_KM[cercana] and cd != cercana:
            hallazgo('direccion_distinta', tipo, id_, nombre, f'la dirección «{direccion}» es de {cd} pero las coordenadas caen en {cercana}')
        elif cd and c and cd != c:
            hallazgo('direccion_vs_ciudad', tipo, id_, nombre, f'la dirección es de {cd} pero el registro dice {c}')
        llave = (round(la, 5), round(lo, 5))
        if tipo in ('lugar', 'reco'):
            vistos.setdefault(llave, []).append((tipo, id_, nombre))
    for llave, xs in vistos.items():
        nombres = {plegar(n) for _, _, n in xs}
        if len(nombres) > 1 and not any(a != b and (a in b or b in a) for a in nombres for b in nombres):
            for tipo, id_, nombre in xs:
                hallazgo('coordenadas_repetidas', tipo, id_, nombre, f'comparte las coordenadas exactas {llave} con: ' + ', '.join(n for _, _, n in xs if n != nombre))
    # LED-201: un punto del plan que apunta a un lugar debe quedar donde está ese lugar
    for p in datos.get('plan', []) or []:
        l = lugares.get(p.get('lugar_id'))
        pa, po, la, lo = numero(p.get('lat')), numero(p.get('lng')), numero((l or {}).get('lat')), numero((l or {}).get('lng'))
        if l and None not in (pa, po, la, lo):
            d = km((pa, po), (la, lo))
            if d > 0.3:
                hallazgo('plan_vs_lugar', 'plan', p.get('id'), p.get('txt'), f'el punto del plan está a {d:.1f} km del lugar «{l.get("nombre")}» al que apunta')
    return H


def ciudades_por_dia(datos):
    # tramos del viaje: [ciudad, noches, (base)] a partir del día de inicio; en la demo el viaje empieza el día 3
    v = (datos.get('viaje') or [{}])[0]
    ini = int(str(v.get('inicio', '0000-00-03'))[-2:])
    d, out = ini, {}
    for t in v.get('tramos', []):
        for _ in range(int(t[1])):
            out[d] = t[0]; d += 1
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--datos', nargs='+', metavar='ARCHIVO', help='uno o más JSON: un objeto con lugares/plan/hoteles/recomendaciones, o una lista (según el nombre: reco, hotel, plan; si no, lugares). Por omisión, la demo de web/muestra.js')
    ap.add_argument('--json', action='store_true', help='salida en JSON')
    a = ap.parse_args()
    try:
        datos = cargar_archivos(a.datos) if a.datos else cargar_demo()
    except (OSError, ValueError) as e:
        print('No pude leer los datos:', e, file=sys.stderr); return 2
    H = revisar(datos, ciudades_por_dia(datos))
    n = sum(len(datos.get(k, []) or []) for k in ('lugares', 'hoteles', 'recomendaciones', 'plan'))
    if a.json:
        print(json.dumps(H, ensure_ascii=False, indent=1))
    else:
        print(f'{n} registros revisados ({"demo" if not a.datos else ", ".join(a.datos)}); {sum(h["nivel"] == "revisar" for h in H)} por revisar, {sum(h["nivel"] == "info" for h in H)} informativos')
        for h in H:
            print(f"  [{h['nivel']}:{h['codigo']}] {h['tipo']} {h['id']} «{h['nombre']}»: {h['detalle']}")
    return 1 if any(h['nivel'] == 'revisar' for h in H) else 0


if __name__ == '__main__':
    sys.exit(main())
