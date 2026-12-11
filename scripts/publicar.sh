#!/bin/bash
# Publica Insieme en Cloudflare Pages (insieme-italia-2027.pages.dev; insieme.pages.dev es de un tercero). Solo con OK del organizador.
# Uso:
#   bash scripts/publicar.sh --armar DIR   arma el paquete EXACTO en DIR y no publica (para probarlo en local: prueba 1 de docs/ACEPTACION_100.md)
#   bash scripts/publicar.sh               arma, revisa y publica
# Lista POSITIVA (auditoría de Codex, 9-dic): solo entra web/ con extensiones de código y estáticos, más el único dato público
# (transporte oficial). Nunca: demo, recomendaciones, comida, hoteles, portal, docs, relevos, correos, PDFs, llaves.
# Lo personal vive en Supabase tras el login (decisión 7, 9-dic). Si una guarda falla, no se publica; con --armar el paquete
# queda para probarlo, pero la salida dice NO PUBLICABLE y termina con código 3.
set -euo pipefail
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"
ARMAR=""
if [ "${1:-}" = "--armar" ]; then ARMAR="${2:?falta la carpeta de destino}"; fi
D="${ARMAR:-$(mktemp -d)/insieme}"
rm -rf "$D"; mkdir -p "$D/datos"

# 1. Copia por lista positiva.
python3 - "$RAIZ" "$D" <<'PY'
import os, re, shutil, sys
raiz, dest = sys.argv[1], sys.argv[2]
EXT = {'.js', '.mjs', '.css', '.html', '.svg', '.jpg', '.jpeg', '.png', '.webp', '.webmanifest', '.woff2'}
NUNCA = re.compile(r'(^|/)(\.env|datos|privado|backup|__pycache__|node_modules)(/|$)|\.respaldo|_privado|\.(pem|key|p12|pdf|json|md|sql|sqlite|db|map)$', re.I)
n = 0
for base, dirs, files in os.walk(os.path.join(raiz, 'web')):
    dirs[:] = [d for d in dirs if not d.startswith('.')]
    for f in files:
        ruta = os.path.join(base, f); rel = os.path.relpath(ruta, raiz)
        if f.startswith('.') or NUNCA.search(rel) or os.path.splitext(f)[1].lower() not in EXT: continue
        os.makedirs(os.path.join(dest, os.path.dirname(rel)), exist_ok=True); shutil.copy2(ruta, os.path.join(dest, rel)); n += 1
shutil.copy2(os.path.join(raiz, 'datos', 'transporte_oficial.json'), os.path.join(dest, 'datos', 'transporte_oficial.json'))
print(f'Copiados {n} archivos de web/ + datos/transporte_oficial.json')
PY
printf '<!DOCTYPE html><meta name="robots" content="noindex, nofollow"><meta http-equiv="refresh" content="0;url=web/"><title>Insieme</title>' > "$D/index.html"
# Que los buscadores no indexen ni la pantalla de entrada (auditoría del 10-dic): cabecera noindex para todo el sitio.
# Sin «Disallow» en robots.txt a propósito: si se les prohíbe entrar, no leen el noindex y la dirección puede quedar listada.
# B04.4: además van las cabeceras de seguridad de scripts/despliegue/_headers (CSP, frame-ancestors, nosniff, Referrer-Policy,
# Permissions-Policy), con el noindex dentro del mismo bloque «/*» (Cloudflare no combina dos bloques iguales).
python3 - "$RAIZ/scripts/despliegue/_headers" "$D/_headers" <<'PY'
import sys
t = open(sys.argv[1], encoding='utf-8').read().split('\n'); out = []; puesto = False
for l in t:
    out.append(l)
    if l.strip() == '/*' and not puesto: out.append('  X-Robots-Tag: noindex, nofollow'); puesto = True
if not puesto: out = ['/*', '  X-Robots-Tag: noindex, nofollow'] + out
open(sys.argv[2], 'w', encoding='utf-8').write('\n'.join(out))
PY

# 2. Revisión de contenido de TODO lo copiado.
set +e
python3 - "$D" <<'PY'
import base64, json, os, re, sys
d = sys.argv[1]; fallas = []
CIUDAD = r"(Roma|N[aá]poles|Napoli|Pompeya|Pompei|Florencia|Firenze|Siena|San Gimignano|Venecia|Venezia)"
MAPA = re.compile(r"\b\d{1,2}\s*:\s*['\"]" + CIUDAD + r"['\"]")
FECHA = re.compile(r"2027-05-(0[2-9]|1[0-9])")
NOMBRE = re.compile(r"\b(" + "|".join(["Os" + "valdo", "La" + "ura", "La" + "u", "Os" + "v", "Bos" + "ch"]) + r")\b")  # armado por partes: el repo no lleva los nombres
CORREO = re.compile(r"[\w.+-]+@[\w-]+\.[\w.-]+")
SECRETO = re.compile(r"sk-ant-[\w-]{10,}|AIza[\w-]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|sb_secret_[\w-]+")
JWT = re.compile(r"eyJ[\w-]+\.(eyJ[\w-]+)\.[\w-]+")
for base, _, files in os.walk(d):
    for f in files:
        ruta = os.path.join(base, f); rel = os.path.relpath(ruta, d)
        if os.path.splitext(f)[1].lower() in {'.jpg', '.jpeg', '.png', '.webp', '.woff2'}: continue
        t = open(ruta, encoding='utf-8', errors='ignore').read()
        vendor = rel.startswith('web/vendor/')
        if rel != 'datos/transporte_oficial.json':
            if len(MAPA.findall(t)) >= 3: fallas.append(f'{rel}: mapa día→ciudad del itinerario ({len(MAPA.findall(t))} entradas)')
            if FECHA.search(t): fallas.append(f'{rel}: fechas del viaje ({FECHA.search(t).group(0)}…)')
        if NOMBRE.search(t) and not vendor: fallas.append(f'{rel}: nombre de pila «{NOMBRE.search(t).group(0)}»')
        if CORREO.search(t) and not vendor: fallas.append(f'{rel}: correo «{CORREO.search(t).group(0)}»')
        if SECRETO.search(t): fallas.append(f'{rel}: secreto incrustado')
        for p in JWT.findall(t):
            try:
                carga = json.loads(base64.urlsafe_b64decode(p + '=' * (-len(p) % 4)))
                if carga.get('role') not in (None, 'anon'): fallas.append(f'{rel}: JWT con rol {carga.get("role")}')
            except Exception: pass
for x in fallas: print('ALTO:', x)
sys.exit(1 if fallas else 0)
PY
REV=$?
set -e
echo "Paquete: $(du -sh "$D" | cut -f1) en $D"
if [ $REV -ne 0 ]; then
  if [ -n "$ARMAR" ]; then echo "NO PUBLICABLE: quedó armado solo para probar en local (cd \"$D\" && python3 -m http.server 8750 --bind 127.0.0.1)."; exit 3; fi
  echo "No se publica."; exit 1
fi
echo "Revisión limpia."
if [ -n "$ARMAR" ]; then echo "Solo armado (no se publicó). Para probarlo: cd \"$D\" && python3 -m http.server 8750 --bind 127.0.0.1"; exit 0; fi
npx wrangler pages project list 2>/dev/null | grep -q "insieme-italia-2027" || npx wrangler pages project create insieme-italia-2027 --production-branch main
nice -n 15 npx wrangler pages deploy "$D" --project-name insieme-italia-2027 --branch main --commit-dirty=true
