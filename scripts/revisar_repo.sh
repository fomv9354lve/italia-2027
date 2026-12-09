#!/bin/bash
# Guarda permanente del repo PÚBLICO (solo código): recorre TODO lo que git rastrearía (git ls-files + no rastreados que .gitignore no excluye)
# con los patrones de scripts/publicar.sh: nombres, correos, secretos, JWT que no sea anon, mapa día→ciudad (3 o más entradas) y fechas del viaje.
# Sale con código 1 si encuentra algo. Los nombres se arman por partes para que este archivo no los lleve escritos.
# Mientras la sesión de SQL no limpie los comentarios con nombres de supabase/migraciones/*.sql y supabase/schema.sql, esas líneas de comentario se ignoran (con aviso).
# Uso: bash scripts/revisar_repo.sh
set -uo pipefail
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
cd "$RAIZ"
( git ls-files; git ls-files --others --exclude-standard ) | sort -u > "${TMPDIR:-/tmp}/revisar_repo.$$"
python3 - "$RAIZ" "${TMPDIR:-/tmp}/revisar_repo.$$" <<'PY'
import base64, json, os, re, sys
raiz, lista = sys.argv[1], sys.argv[2]
P = lambda *x: ''.join(x)
CIUDAD = r"(Roma|N[aá]poles|Napoli|Pompeya|Pompei|Florencia|Firenze|Siena|San Gimignano|Venecia|Venezia)"
MAPA = re.compile(r"\b\d{1,2}[\"']?\s*:\s*['\"]" + CIUDAD + r"['\"]")
FECHA = re.compile(r"2027-05-(0[2-9]|1[0-9])|202705(0[2-9]|1[0-9])|\b2027,\s*(4|5)\b")
NOMBRE = re.compile(r"\b(" + "|".join([P("Os", "valdo"), P("La", "ura"), P("La", "u"), P("Os", "v"), P("Bos", "ch")]) + r")\b")
NOMBRE_I = re.compile("|".join([P("os", "valdo"), P("lau", "ra"), P("bos", "ch"), P("fomv", "9354"), P("lebos", "chr")]), re.I)
CORREO = re.compile(r"[\w.+-]+@([\w-]+(?:\.[A-Za-z][\w-]*)+)")
# Dominios inventados o públicos que no son correos reales de nadie.
OK_DOM = re.compile(r"^(prueba\.(invalid|local)|ejemplo\.com|x\.com|y\.z|x\.it|x\.test|evil\.example|demo|tubanco\.com|geosphere\.at|hotel-demo\.example|example\.(com|org)|insieme)$", re.I)
SECRETO = re.compile(r"sk-ant-[\w-]{10,}|AIza[\w-]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|sb_secret_[\w-]+")
JWT = re.compile(r"eyJ[\w-]+\.(eyJ[\w-]+)\.[\w-]+")
SQL_PENDIENTE = re.compile(r"^supabase/(migraciones/.*\.sql|schema\.sql)$")
BIN = {'.jpg', '.jpeg', '.png', '.webp', '.woff2', '.pb', '.pdf', '.ico'}
def sin_comentario_sql(l):
    # Quita el comentario «--» (fuera de comillas) de una línea SQL.
    q = None
    for i, c in enumerate(l):
        if q: q = None if c == q else q
        elif c in "'\"": q = c
        elif l.startswith('--', i): return l[:i]
    return l
fallas, pendientes = [], {}
for rel in [x for x in open(lista).read().split('\n') if x]:
    ruta = os.path.join(raiz, rel)
    if not os.path.isfile(ruta) or os.path.splitext(rel)[1].lower() in BIN: continue
    vendor = rel.startswith('web/vendor/')
    texto = open(ruta, encoding='utf-8', errors='ignore').read()
    sql = bool(SQL_PENDIENTE.match(rel))
    lineas = texto.split('\n')
    if sql:
        # Solo se omiten los nombres y las fechas que viven en comentarios; lo que esté en código SQL sí se revisa.
        for n, l in enumerate(lineas, 1):
            if NOMBRE.search(l) or NOMBRE_I.search(l) or re.search(r"\d{4}\s*(mayo|-05)|mayo 2027", l):
                if NOMBRE.search(sin_comentario_sql(l)) or NOMBRE_I.search(sin_comentario_sql(l)): fallas.append(f'{rel}:{n}: nombre en código SQL')
                else: pendientes.setdefault(rel, []).append(n)
        revisar = '\n'.join(sin_comentario_sql(l) for l in lineas)
        nombres = False
    else:
        revisar, nombres = texto, not vendor
    def donde(rx):
        m = rx.search(revisar); return revisar.count('\n', 0, m.start()) + 1 if m else 0
    if rel != 'datos/transporte_oficial.json':
        k = len(MAPA.findall(revisar))
        if k >= 3: fallas.append(f'{rel}:{donde(MAPA)}: mapa día→ciudad del itinerario ({k} entradas)')
        if FECHA.search(revisar): fallas.append(f'{rel}:{donde(FECHA)}: fecha del viaje')
    if nombres and (NOMBRE.search(revisar) or NOMBRE_I.search(revisar)): fallas.append(f'{rel}:{donde(NOMBRE) or donde(NOMBRE_I)}: nombre de pila, apellido o cuenta')
    if not vendor:
        for m in CORREO.finditer(revisar):
            if not OK_DOM.match(m.group(1)): fallas.append(f'{rel}:{revisar.count(chr(10), 0, m.start()) + 1}: correo con dominio no inventado'); break
    if SECRETO.search(revisar): fallas.append(f'{rel}:{donde(SECRETO)}: secreto incrustado')
    for p in JWT.findall(revisar):
        try:
            carga = json.loads(base64.urlsafe_b64decode(p + '=' * (-len(p) % 4)))
            if carga.get('role') not in (None, 'anon'): fallas.append(f'{rel}: JWT con rol {carga.get("role")}')
        except Exception: pass
for x in fallas: print('ALTO:', x)
if pendientes:
    print('AVISO: líneas de COMENTARIO con nombres o fechas siguen pendientes de limpiar (se ignoran por ahora):')
    for r, ns in pendientes.items(): print(f'  {r}: {",".join(map(str, ns))}')
print(f'revisar_repo: {len(fallas)} hallazgo(s)')
sys.exit(1 if fallas else 0)
PY
rc=$?; rm -f "${TMPDIR:-/tmp}/revisar_repo.$$"; exit $rc
