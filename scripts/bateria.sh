#!/bin/bash
# Batería completa de Insieme (v53, ARQ-04): DESCUBRE las pruebas por patrón, corre UNA a la vez con `nice -n 15` y deja un resumen.
# Uso: BASE=http://localhost:8767 bash scripts/bateria.sh [carpeta del proyecto] [carpeta de evidencia]
#   Por omisión: el proyecto es la carpeta de este guion y la evidencia va a <proyecto>/.bateria/ (la raíz queda fuera del repo público por el .gitignore).
# El servidor, para las pruebas de navegador, debe ser scripts/servidor_pruebas.py (con `python3 -m http.server` las cargas en paralelo se cortan:
# ver evidencia/servidor_pruebas/CAUSA.md). Sin BASE, solo corren las de Node y se avisa.
#
# Qué corre: scripts/prueba_*.mjs, scripts/verifica_votos.mjs y scripts/prueba_*.py, salvo las EXCLUSIONES de abajo. Una prueba nueva entra sola.
# Cómo juzga: una prueba FALLA si (a) su código de salida no es 0, o (b) su última línea de resumen dice fallas > 0 o «X de Y» con X < Y
#   («N bien, M fallas» de r9/chk, «N ok, M fallas», «X de Y»), o (c) en la cola del log aparece «N fallas/mal/fallan» con N > 0. La línea de resumen que se muestra es la última del log.
# «waiting for #app» es carga de la máquina, no un defecto: esa falla se repite UNA vez (queda anotado «reintento»).
# Resultado: <evidencia>/resumen.txt, con una línea por prueba y al final «RESULTADO: VERDE|ROJO · sw=<versión de web/sw.js> · BASE=…».
#   scripts/publicar.sh lee esa última línea y se niega a publicar si no es VERDE para la versión actual del service worker.
# Con BARRIDOS=1 se añaden, al final y también de uno en uno, los barridos responsivos (chromium, webkit, firefox) y el temporal (largos).
# Seis procesos como máximo (regla 10 de AI Projects): aquí es uno solo.

AQUI="$(cd "$(dirname "$0")/.." && pwd)"
PROY="${1:-$AQUI}"; cd "$PROY" || exit 2
E="${2:-$PROY/.bateria}"; mkdir -p "$E"; R="$E/resumen.txt"
V="$(grep -m1 -oE "const V = '[^']+'" web/sw.js | sed "s/.*= '//; s/'//")"
echo "batería · $(date '+%Y-%m-%d %H:%M') · sw=$V · BASE=${BASE:-(sin BASE: solo Node)}" > "$R"; T0=$SECONDS

# ---- EXCLUSIONES (explícitas; todo lo demás se corre) ----
# Piden una base Supabase local (docker/psql, 54321/54322): se corren aparte con scripts/auditoria/base_local.sh.
# Piden argumentos obligatorios (puerto, ruta, etc.): se corren a mano.
# Medidores y cargadores: no son pruebas (sin aserción ni código de salida), aunque vivan junto a ellas.
EXCLUIR_NODE=" prueba_privacidad_servidor prueba_migracion prueba_p9_votos_salida prueba_vigia_cambios "                        # base local (la línea base de Node es 97 de 97 sin estas)
EXCLUIR_PY=" prueba_cert_borrar_mientras_edita prueba_cert_primer_uso prueba_cert_sin_conexion prueba_compat_v49_local prueba_ola1_integridad prueba_ola1_integridad_local prueba_ola3_integridad prueba_p9_seguridad_local prueba_p9_votos_salida prueba_r9_base_local prueba_votacion_salida_local "   # base local
EXCLUIR_PY="$EXCLUIR_PY prueba_contrato_local prueba_dos_cuentas_ui "                                       # base local y argumentos
EXCLUIR_PY="$EXCLUIR_PY prueba_buscador_respaldo prueba_red_vuelve prueba_sin_migracion "                    # piden argumentos (a mano)

# Resumen de una prueba: se miran las últimas 6 líneas. MAL si dicen N fallas/mal/fallan (N > 0), «X de Y» o «X/Y» con X < Y en la última línea, o FAIL/✗.
# ARQ-04: una prueba que sale con 0 pero NO deja ninguna línea de resumen reconocible en la cola (ni «N bien», «N pruebas», «X de Y», «ok»…) es una prueba muda:
# queda marcada SIN_RESUMEN, se cuenta aparte y impide el VERDE (no se puede distinguir de un guion que no comprobó nada).
RESUMEN_RE='[0-9]+ *(bien|ok|pruebas?|comprobaciones?|pasan|pasaron|pasa|guardias|grupos|fallas?|mal|fallan|con falla|failed|passed)|[0-9]+ *(de|of|/) *[0-9]+|(^|[^[:alnum:]_])ok([^[:alnum:]_]|$)|todas bien|se cumplen'
FALLA_RE='(^|[,;·(] *)([1-9][0-9]*) +(fallas?|fallan|mal|con falla|failed|FAIL)|(fallas?|fallan|failed) +([1-9][0-9]*)'
juzga() {  # juzga <código> <log> → imprime OK | SIN_RESUMEN | MAL:<motivo>
  local c="$1" log="$2" cola ult; cola="$(grep -a -v '^R9 ' "$log" | tail -6)"; ult="$(grep -a -v '^R9 ' "$log" | grep -v '^ *$' | tail -1)"
  [ "$c" != 0 ] && { echo "MAL:exit $c"; return; }
  if [[ "$cola" =~ $FALLA_RE ]]; then echo "MAL:fallas en el resumen"; return; fi
  if [[ "$ult" =~ ([0-9]+)\ (de|of)\ ([0-9]+) ]] && [ "${BASH_REMATCH[1]}" -lt "${BASH_REMATCH[3]}" ]; then echo "MAL:${BASH_REMATCH[1]} de ${BASH_REMATCH[3]}"; return; fi
  if [[ "$ult" =~ ([0-9]+)/([0-9]+) ]] && [ "${BASH_REMATCH[1]}" -lt "${BASH_REMATCH[2]}" ]; then echo "MAL:${BASH_REMATCH[1]}/${BASH_REMATCH[2]}"; return; fi
  if ! printf '%s\n' "$cola" | grep -a -Eiq "$RESUMEN_RE"; then echo "SIN_RESUMEN:sin línea de resumen"; return; fi
  echo OK
}
# PARTE=i/n corre solo una de cada n pruebas (la usa scripts/bateria_partes.sh); LISTA=1 solo escribe los nombres que tocarían, sin correr nada.
CUENTA=0
una() {  # una <nombre> <comando...>
  CUENTA=$((CUENTA+1))
  if [ -n "${PARTE:-}" ] && [ $(( (CUENTA-1) % ${PARTE#*/} + 1 )) != "${PARTE%/*}" ]; then return; fi
  if [ "${LISTA:-0}" = 1 ]; then echo "LISTA $1" >> "$R"; return; fi
  local n="$1"; shift; local t0=$SECONDS nota="" c v
  # Las pruebas no heredan el reparto: una de ellas corre esta misma batería y contaría de menos.
  nice -n 15 env -u PARTE -u PARTES -u LISTA "$@" > "$E/$n.log" 2>&1; c=$?; v="$(juzga $c "$E/$n.log")"
  if [ "$v" != OK ] && grep -qiE "waiting for .*#app|#app.*Timeout|Timeout.*#app" "$E/$n.log"; then
    nota=" · reintento"; nice -n 15 env -u PARTE -u PARTES -u LISTA "$@" > "$E/$n.log" 2>&1; c=$?; v="$(juzga $c "$E/$n.log")"
  fi
  printf "%-8s %-34s exit %-3s %4ss%s · %s\n" "${v%%:*}" "$n" "$c" "$((SECONDS-t0))" "$nota" "$(tail -1 "$E/$n.log" | cut -c1-90)$([ "$v" = OK ] || echo " · $v")" >> "$R"
}

for f in scripts/prueba_*.mjs scripts/verifica_votos.mjs; do
  [ -e "$f" ] || continue; n="$(basename "$f" .mjs)"; case "$EXCLUIR_NODE" in *" $n "*) continue;; esac
  una "$n" node "$f"
done
if [ -n "${BASE:-}" ]; then
  for f in scripts/prueba_*.py; do
    [ -e "$f" ] || continue; n="$(basename "$f" .py)"; case "$EXCLUIR_PY" in *" $n "*) continue;; esac
    una "$n" python3 "$f"
  done
  if [ "${BARRIDOS:-0}" = 1 ]; then
    for m in chromium webkit firefox; do MOTOR=$m una "responsivo_$m" python3 scripts/auditoria/barrido_responsivo.py "$E/responsivo_$m"; done
    una barrido_temporal python3 scripts/auditoria/barrido_temporal.py "$E/temporal"
  fi
else
  echo "AVISO    sin BASE: no se corrieron las pruebas de navegador (.py); el resultado no puede ser VERDE" >> "$R"
fi

MAL="$(grep -c -E '^MAL' "$R")"; SINRES="$(grep -c -E '^SIN_RESUMEN' "$R")"; AVISO="$(grep -c '^AVISO' "$R")"
[ "${LISTA:-0}" = 1 ] && exit 0
if [ "$MAL" = 0 ] && [ "$AVISO" = 0 ] && [ "$SINRES" = 0 ] && [ -z "${PARTE:-}" ]; then EST=VERDE; elif [ "$MAL$AVISO$SINRES" = 000 ]; then EST=PARCIAL; else EST=ROJO; fi
echo "fin $(date '+%H:%M') · $((SECONDS-T0)) s · pruebas con MAL: $MAL · SIN_RESUMEN: $SINRES" >> "$R"
echo "RESULTADO: $EST · sw=$V · BASE=${BASE:-sin}" >> "$R"
tail -2 "$R"
[ "$EST" != ROJO ] && { [ "$EST" = VERDE ] || [ -n "${PARTE:-}" ]; }
