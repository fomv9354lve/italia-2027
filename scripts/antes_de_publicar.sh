#!/bin/bash
# Antes de publicar (v53, ARQ-04): encadena las guardas, el barrido de Node y la batería, y deja el veredicto en .bateria/resumen.txt,
# que scripts/publicar.sh exige VERDE para la versión actual de web/sw.js. No publica nada.
# GitHub Actions no procede: el .gitignore del repo público deja fuera .github/ (solo admite web/, supabase/, scripts/ y README.md), así que un flujo ahí no se subiría.
# Uso: BASE=http://localhost:<puerto> bash scripts/antes_de_publicar.sh   (BASE: servidor de scripts/servidor_pruebas.py sobre el repo)
# Una cosa a la vez y con nice -n 15 (regla 10 de AI Projects). Se detiene en la primera guarda que falle.
set -u
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"; cd "$RAIZ"
[ -n "${BASE:-}" ] || { echo "Falta BASE (servidor de pruebas). Sin él la batería no corre las pruebas de navegador y no puede quedar en VERDE."; exit 2; }
paso() { echo "== $1"; shift; nice -n 15 "$@" || { echo "FALLÓ: $*"; exit 1; }; }
for f in web/*.js; do paso "node --check $f" node --check "$f"; done
paso "revisar_repo (nombres, correos, llaves, fechas)" bash scripts/revisar_repo.sh
paso "sync_bloque6a --comprobar" python3 scripts/sync_bloque6a.py --comprobar
paso "armar_datos_publicos --comprobar" python3 scripts/armar_datos_publicos.py --comprobar
paso "armar el paquete sin publicar" bash scripts/publicar.sh --armar "${TMPDIR:-/tmp}/insieme_antes_de_publicar"
echo "== batería (Node y navegador, una a la vez)"
if [ "${PARTES:-1}" -gt 1 ]; then bash scripts/bateria_partes.sh; else bash scripts/bateria.sh "$RAIZ" "$RAIZ/.bateria"; fi; c=$?
tail -3 "$RAIZ/.bateria/resumen.txt"
[ $c = 0 ] && echo "LISTO: publicar.sh ya puede publicar esta versión (con OK directo del organizador)." || echo "NO LISTO: hay pruebas en MAL (ver .bateria/resumen.txt)."
exit $c
