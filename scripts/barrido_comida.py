# Barrido completo de lugares para comer desde OpenStreetMap (gratis, sin llave), por ciudad.
# Uso: python3 scripts/barrido_comida.py  → datos/comida_osm.json
import json, time, urllib.request, urllib.parse
ZONAS = {  # zona caminable donde van a estar (sur, oeste, norte, este)
  'Roma': (41.870, 12.440, 41.925, 12.515),
  'Nápoles': (40.825, 14.215, 40.870, 14.275),
  'Pompeya': (40.740, 14.470, 40.760, 14.510),
  'Florencia': (43.755, 11.230, 43.790, 11.280),
  'Siena': (43.305, 11.315, 43.330, 11.345),
  'San Gimignano': (43.460, 11.035, 43.475, 11.050),
  'Venecia': (45.425, 12.300, 45.448, 12.370),
}
TIPOS = 'restaurant|cafe|bar|fast_food|ice_cream|pub|food_court'
out = []
for ciudad, (s, w, n, e) in ZONAS.items():
    q = f'[out:json][timeout:120];(nwr["amenity"~"^({TIPOS})$"]({s},{w},{n},{e});nwr["shop"~"^(bakery|pastry|deli|cheese|wine)$"]({s},{w},{n},{e}););out center tags;'
    req = urllib.request.Request('https://overpass-api.de/api/interpreter', data=urllib.parse.urlencode({'data': q}).encode(), headers={'User-Agent': 'insieme-trip-app/0.1'})
    for intento in range(3):
        try:
            els = json.load(urllib.request.urlopen(req, timeout=180))['elements']; break
        except Exception as ex:
            print(ciudad, 'reintento', ex); time.sleep(20)
    else:
        els = []
    for x in els:
        t = x.get('tags', {})
        if not t.get('name'): continue
        out.append({'ciudad': ciudad, 'osm': f"{x['type']}/{x['id']}", 'nombre': t['name'],
                    'lat': x.get('lat') or x.get('center', {}).get('lat'), 'lng': x.get('lon') or x.get('center', {}).get('lon'),
                    'tipo': t.get('amenity') or t.get('shop'), 'cocina': t.get('cuisine'), 'veg': t.get('diet:vegetarian'), 'vegan': t.get('diet:vegan'),
                    'horario': t.get('opening_hours'), 'web': t.get('website') or t.get('contact:website'), 'tel': t.get('phone') or t.get('contact:phone'),
                    'calle': ' '.join(filter(None, [t.get('addr:street'), t.get('addr:housenumber')])) or None})
    print(ciudad, len(els)); time.sleep(8)
json.dump(out, open('datos/comida_osm.json', 'w'), ensure_ascii=False)
print('total', len(out))
