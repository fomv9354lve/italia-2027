# Auditoría editorial · inventario de textos (COPY_INVENTORY, columna «original»).
# Saca TODOS los textos de interfaz del código: pares tr('inglés', 'español') de web/*.js y data-en / data-es de web/index.html.
# Mecánico: no propone nada. Las columnas de propuesta se llenan en la auditoría editorial.
# Correr: python3 scripts/auditoria/inventario_textos.py [salida.csv]
import os, re, sys, csv, glob
RAIZ = os.path.join(os.path.dirname(__file__), '..', '..')
SALIDA = sys.argv[1] if len(sys.argv) > 1 else os.path.join(RAIZ, 'docs', 'auditoria_2026-12-09', 'COPY_INVENTORY.csv')

def literal(s, i):
    """Lee un literal de cadena JS que empieza en s[i] (' " o `). Devuelve (texto, fin) o None."""
    q = s[i]
    if q not in '\'"`': return None
    j, out = i + 1, []
    while j < len(s):
        c = s[j]
        if c == '\\': out.append(s[j + 1] if j + 1 < len(s) else ''); j += 2; continue
        if q == '`' and c == '$' and s[j + 1:j + 2] == '{':
            k, prof = j + 2, 1
            while k < len(s) and prof:
                if s[k] == '{': prof += 1
                elif s[k] == '}': prof -= 1
                elif s[k] in '\'"`':
                    r = literal(s, k)
                    if r: k = r[1] - 1
                k += 1
            out.append('{' + re.sub(r'\s+', ' ', s[j + 2:k - 1]).strip()[:28] + '}'); j = k; continue
        if c == q: return ''.join(out), j + 1
        out.append(c); j += 1
    return None

filas = []
for f in sorted(glob.glob(os.path.join(RAIZ, 'web', '*.js')) + glob.glob(os.path.join(RAIZ, 'web', 'motor', '*.js')) + glob.glob(os.path.join(RAIZ, 'web', 'offline', '*.js'))):
    if os.path.basename(f) in ('muestra.js', 'config.js', 'sw.js'): continue
    s = open(f, encoding='utf-8').read(); rel = os.path.relpath(f, RAIZ)
    for m in re.finditer(r'(?<![A-Za-z0-9_$.])tr\(\s*', s):
        a = literal(s, m.end())
        if not a: continue
        k = a[1]
        while k < len(s) and s[k] in ' \n\t': k += 1
        if s[k:k + 1] != ',': continue
        k += 1
        while k < len(s) and s[k] in ' \n\t': k += 1
        b = literal(s, k)
        if not b: continue
        filas.append([rel, s.count('\n', 0, m.start()) + 1, a[0].strip(), b[0].strip()])
h = open(os.path.join(RAIZ, 'web', 'index.html'), encoding='utf-8').read()
for m in re.finditer(r'data-(aria-)?en="([^"]*)"\s+data-(?:aria-)?es="([^"]*)"', h):
    filas.append(['web/index.html', h.count('\n', 0, m.start()) + 1, m.group(2), m.group(3)])

from collections import Counter
rep = Counter(x[2] for x in filas)
ES_EN_EN = re.compile(r'[áéíóúñ¿¡]', re.I)
with open(SALIDA, 'w', encoding='utf-8', newline='') as fh:
    w = csv.writer(fh); w.writerow(['id', 'archivo_linea', 'texto_en', 'texto_es', 'palabras_en', 'veces_que_aparece', 'texto_propuesto', 'motivo', 'decision'])
    for i, (f, l, en, es) in enumerate(filas, 1):
        w.writerow([f'T{i:04d}', f'{f}:{l}', en, es, len(en.split()), rep[en], '', '', ''])
print(f'{len(filas)} textos en {len(set(x[0] for x in filas))} archivos; {len(rep)} distintos; {sum(1 for v in rep.values() if v > 1)} repetidos textualmente')
print('palabras en inglés:', sum(len(x[2].split()) for x in filas))
largos = sorted(filas, key=lambda x: -len(x[2].split()))[:8]
print('los más largos:'); [print(f'  {len(x[2].split()):3d} palabras · {x[0]}:{x[1]} · {x[2][:110]}') for x in largos]
print('por archivo:', dict(Counter(x[0] for x in filas).most_common()))
buscar = ['Free stretch', 'no vote', 'Add something of your own', 'Add by hand', 'Traveler B', 'Picked for you two', 'Split up', 'Each on your own', "'Go'", 'Not confirmed', 'No data', 'may not arrive', 'approx', 'estimate', 'Flexible']
for b in buscar:
    n = [x for x in filas if b.strip("'").lower() in x[2].lower()] if b != "'Go'" else [x for x in filas if x[2] == 'Go']
    print(f'  «{b}»: {len(n)} textos' + (f' (ej. {n[0][0]}:{n[0][1]})' if n else ''))
