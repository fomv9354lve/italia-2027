#!/usr/bin/env python3
"""Ola 4 (comer2): deriva de datos/comida_osm.json (OpenStreetMap) lo ESTRUCTURADO que sostiene tres cosas, sin deducir nada del nombre:
  1) datos/tipo_local_osm.json: para lugares del portal (sin verificar) con UNA sola ficha OSM de nombre idéntico en su ciudad: amenity (bar/pub/cafe/fast_food...),
     cocina, diet:vegetarian, diet:vegan. `base` = 'tipo_local' si diet:vegan=only o diet:vegetarian=only (pecera imposible), 'formato' si amenity=fast_food.
  2) horario.franjas (minutos por día de semana, 0=domingo) en los restaurantes verificados, solo cuando la ficha OSM está a menos de 25 m con nombre parecido
     y su opening_hours es de la forma simple («Mo-Sa 12:30-15:00, 19:30-23:00»). Cualquier otra cosa (PH, off, week, +) no se interpreta.
Idempotente. Uso: python3 scripts/derivar_tipo_local.py [--escribir]  (sin la bandera solo imprime el resumen)."""
import json, re, sys, math, unicodedata, collections
D = 'datos/'
osm = json.load(open(D + 'comida_osm.json'))
portal = json.load(open(D + 'portal_food.json'))
def norm(s):
    s = unicodedata.normalize('NFD', (s or '').lower()); s = re.sub(r'[̀-ͯ]', '', s)
    return ' '.join(re.sub(r'[^a-z0-9 ]', ' ', s).split())
def dist(a, b):
    r = math.pi / 180; x = math.sin((b[0]-a[0])*r/2)**2 + math.cos(a[0]*r)*math.cos(b[0]*r)*math.sin((b[1]-a[1])*r/2)**2
    return 12742e3 * math.asin(math.sqrt(x))
DIAS = {'Su': 0, 'Mo': 1, 'Tu': 2, 'We': 3, 'Th': 4, 'Fr': 5, 'Sa': 6}
ORD = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']
def dias(t):
    out = set()
    for p in t.split(','):
        m = re.fullmatch(r'(Mo|Tu|We|Th|Fr|Sa|Su)(?:-(Mo|Tu|We|Th|Fr|Sa|Su))?', p.strip())
        if not m: return None
        a, b = ORD.index(m.group(1)), ORD.index(m.group(2) or m.group(1))
        i = a
        while True:
            out.add(DIAS[ORD[i]])
            if i == b: break
            i = (i + 1) % 7
    return out
def franjas(h):
    if not h or re.search(r'PH|off|week|sunrise|sunset|\+|\[|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|open|"', h): return None
    res = {}
    for regla in [x.strip() for x in h.split(';') if x.strip()]:
        m = re.fullmatch(r'((?:(?:Mo|Tu|We|Th|Fr|Sa|Su)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?)(?:,\s*(?:Mo|Tu|We|Th|Fr|Sa|Su)(?:-(?:Mo|Tu|We|Th|Fr|Sa|Su))?)*)?\s*((?:\d{1,2}:\d{2}-\d{1,2}:\d{2})(?:\s*,\s*\d{1,2}:\d{2}-\d{1,2}:\d{2})*)', regla)
        if not m: return None
        ds = dias(m.group(1)) if m.group(1) else set(range(7))
        if ds is None: return None
        rng = []
        for a, b in re.findall(r'(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})', m.group(2)) and [(x[0]+':'+x[1], x[2]+':'+x[3]) for x in re.findall(r'(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})', m.group(2))]:
            ia = int(a[:-3]) * 60 + int(a[-2:]); ib = int(b[:-3]) * 60 + int(b[-2:])
            if ib <= ia: ib += 1440
            rng.append([ia, ib])
        for d in ds: res[d] = rng
    return {str(k): v for k, v in sorted(res.items())} if res else None
por_ciudad = collections.defaultdict(lambda: collections.defaultdict(list))
for x in osm: por_ciudad[x['ciudad']][norm(x['nombre'])].append(x)
# --- 1) tipo de local de los lugares del portal ---
verificados = {}
for f in ('norte', 'sur'):
    for r in json.load(open(D + f'comida_verificada_{f}.json')): verificados[r['id']] = r
nombres_verif = {norm(r['nombre']) for r in verificados.values()}
salida = []; ambiguos = []
CIUDAD_PORTAL = {}
for p in portal:
    x = p['data']; d = x.get('d')  # misma regla que scripts/migrar_portal.mjs (ciudadDeDia)
    ciudad = x.get('city') or (None if not d else 'Roma' if d <= 6 else 'Nápoles' if d <= 9 else 'Florencia' if d <= 13 else 'Siena' if d <= 15 else 'Venecia')
    if not ciudad: continue
    if norm(x['n']) in nombres_verif: continue  # ya está como restaurante verificado: su `comidas` y su pecera mandan
    cand = por_ciudad[ciudad].get(norm(x['n']), [])
    if not cand: continue
    if len(cand) > 1: ambiguos.append((p['id'], x['n'], len(cand))); continue
    o = cand[0]
    if x.get('lat') and dist((x['lat'], x['lng']), (o['lat'], o['lng'])) > 600: ambiguos.append((p['id'], x['n'], 'lejos')); continue
    solo = o.get('vegan') == 'only' or o.get('veg') == 'only'
    base = 'tipo_local' if solo else 'formato' if o['tipo'] == 'fast_food' else None
    salida.append({'id': p['id'], 'nombre': x['n'], 'ciudad': ciudad, 'osm': o['osm'], 'amenity': o['tipo'], 'cocina': o['cocina'], 'veg': o['veg'], 'vegan': o['vegan'], 'base': base})
salida.sort(key=lambda r: r['id'])
# --- 2) franjas de los verificados ---
nf = 0; sin = []
for f in ('norte', 'sur'):
    ruta = D + f'comida_verificada_{f}.json'; rows = json.load(open(ruta)); cambio = False
    for r in rows:
        best = None
        if r.get('lat') is None or r.get('lng') is None: sin.append(r['id']); continue
        for x in osm:
            if x['ciudad'] != r['ciudad']: continue
            d = dist((r['lat'], r['lng']), (x['lat'], x['lng']))
            if d < 25 and set(norm(x['nombre']).split()) & (set(norm(r['nombre']).split()) - {'da', 'il', 'la', 'al', 'di', 'e', 'de', 'del', 'osteria', 'trattoria', 'ristorante', 'pizzeria', 'cantina', 'antica', 'antico'}):
                if not best or d < best[0]: best = (d, x)
        h = r.get('horario') or {}
        fr = franjas(best[1]['horario']) if best else None
        if fr: 
            nf += 1
            if h.get('franjas') != fr or h.get('franjas_fuente') != 'OpenStreetMap ' + best[1]['osm']: h['franjas'] = fr; h['franjas_fuente'] = 'OpenStreetMap ' + best[1]['osm']; r['horario'] = h; cambio = True
        else: sin.append(r['id'])
    if cambio and '--escribir' in sys.argv: json.dump(rows, open(ruta, 'w'), ensure_ascii=False, indent=1); open(ruta, 'a').write('\n')
if '--escribir' in sys.argv: json.dump(salida, open(D + 'tipo_local_osm.json', 'w'), ensure_ascii=False, indent=1); open(D + 'tipo_local_osm.json', 'a').write('\n')
print(json.dumps({'tipo_local_osm': len(salida), 'por_base': collections.Counter(r['base'] for r in salida), 'por_amenity': collections.Counter(r['amenity'] for r in salida), 'ambiguos_o_lejos': ambiguos, 'franjas_verificados': nf, 'verificados_sin_franjas': len(sin)}, ensure_ascii=False, default=dict))
