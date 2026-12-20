#!/bin/bash
# Publica Insieme en Cloudflare Pages (insieme-italia-2027.pages.dev; insieme.pages.dev es de un tercero). Solo con OK del organizador.
# Uso:
#   bash scripts/publicar.sh --armar DIR   arma el paquete EXACTO en DIR y no publica (para probarlo en local: prueba 1 de docs/ACEPTACION_100.md)
#   bash scripts/publicar.sh               arma, revisa y publica
#   bash scripts/publicar.sh --verificar URL   no publica: hace GET de web/sw.js, web/app.js y web/index.html en URL (https://… o file://…) y
#                                          comprueba que el sitio sirve la versión de web/sw.js de este repo (v53, ARQ-05). Es el modo de prueba en seco.
# PUERTA (v53, ARQ-04): para publicar de verdad hace falta que scripts/antes_de_publicar.sh haya dejado en .bateria/resumen.txt la línea
# «RESULTADO: VERDE · sw=<versión actual de web/sw.js>» y que nada de web/ sea más nuevo que ese resumen. Si no, se niega. No hay modo de saltársela.
#
# VUELTA ATRÁS (v53, ARQ-05) si lo publicado sale mal. Cloudflare Pages conserva cada despliegue anterior (no se pudo comprobar desde aquí; confirmarlo
# en el panel la primera vez que haga falta). Opciones, de la más segura a la más rápida:
#   1. Panel de Cloudflare: Workers & Pages > insieme-italia-2027 > Deployments > el despliegue anterior bueno > «Rollback to this deployment».
#   2. API: POST https://api.cloudflare.com/client/v4/accounts/<cuenta>/pages/projects/insieme-italia-2027/deployments/<id_anterior>/rollback
#      (el <id_anterior> sale de `npx wrangler pages deployment list --project-name insieme-italia-2027`). wrangler no trae un subcomando «rollback» para Pages.
#   3. Volver a publicar el código bueno: extraer la candidata anterior (docs/road-to-9/candidata_*.tgz), correr aquí scripts/publicar.sh desde esa copia.
# Después del rollback, correr `bash scripts/publicar.sh --verificar https://insieme-italia-2027.pages.dev/web/` (el «web/» importa) para confirmar qué versión sirve.
# Los teléfonos con la versión mala toman el sw.js anterior en su siguiente carga (sw.js se sirve con no-cache y su contenido cambia): no hay que tocar nada en ellos.
# Lista POSITIVA (auditoría de Codex, 9-dic): solo entra web/ con extensiones de código y estáticos, más el único dato público
# (transporte oficial). Nunca: demo, recomendaciones, comida, hoteles, portal, docs, relevos, correos, PDFs, llaves.
# Lo personal vive en Supabase tras el login (decisión 7, 9-dic). Si una guarda falla, no se publica; con --armar el paquete
# queda para probarlo, pero la salida dice NO PUBLICABLE y termina con código 3.
set -euo pipefail
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"

# Versión del service worker de un sw.js (texto por stdin).
version_sw() { grep -m1 -oE "const V = '[^']+'" | sed "s/.*= '//; s/'//"; }
# Comprueba por GET que BASE_URL (carpeta que contiene sw.js, app.js e index.html) sirve la versión local. Reintenta: la propagación tarda segundos.
verificar_sitio() {
  local url="${1%/}" esperado inten=0 vivo; esperado="$(version_sw < "$RAIZ/web/sw.js")"
  while [ $inten -lt 6 ]; do
    vivo="$(curl -fsSL --max-time 20 "$url/sw.js" 2>/dev/null | version_sw || true)"
    if [ "$vivo" = "$esperado" ]; then
      for f in app.js index.html; do
        [ "$(curl -fsSL --max-time 20 "$url/$f" | shasum -a 256 | cut -d' ' -f1)" = "$(shasum -a 256 < "$RAIZ/web/$f" | cut -d' ' -f1)" ] \
          || { echo "VERIFICACIÓN FALLÓ: $url/$f no es igual al de web/$f"; return 1; }
      done
      echo "VERIFICADO: $url sirve $esperado y app.js e index.html coinciden con web/."; return 0
    fi
    inten=$((inten+1)); echo "   (intento $inten: el sitio sirve «${vivo:-nada}», se espera «${esperado}»)"; [ $inten -lt 6 ] && sleep "${ESPERA_VERIFICAR:-10}"
  done
  echo "VERIFICACIÓN FALLÓ: $url no sirve $esperado. Si acabas de publicar, mira la VUELTA ATRÁS arriba."; return 1
}
if [ "${1:-}" = "--verificar" ]; then verificar_sitio "${2:?falta la URL (https://… o file://…)}"; exit $?; fi
ARMAR=""
if [ "${1:-}" = "--armar" ]; then ARMAR="${2:?falta la carpeta de destino}"; fi
# Puerta (ARQ-04): sin batería en verde para la versión actual del service worker, no se publica (con --armar no hace falta: no publica).
if [ -z "$ARMAR" ]; then
  RES="$RAIZ/.bateria/resumen.txt"; VACT="$(version_sw < "$RAIZ/web/sw.js")"
  [ -f "$RES" ] || { echo "No se publica: no hay $RES. Corre primero: BASE=http://localhost:<puerto> bash scripts/antes_de_publicar.sh"; exit 4; }
  [ "$(tail -1 "$RES")" = "$(grep -m1 -F "RESULTADO: VERDE · sw=$VACT " "$RES" || echo NO)" ] \
    || { echo "No se publica: el último resumen de la batería no está en VERDE para sw=$VACT ($(tail -1 "$RES"))."; exit 4; }
  [ -z "$(find "$RAIZ/web" -type f -newer "$RES" -print -quit)" ] \
    || { echo "No se publica: web/ cambió después de la última batería. Vuelve a correr scripts/antes_de_publicar.sh."; exit 4; }
fi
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
# ARQ-05: comprobar por GET que el sitio ya sirve esta versión (si no, el script termina con error y la salida remite a la vuelta atrás).
verificar_sitio "https://insieme-italia-2027.pages.dev/web/"
