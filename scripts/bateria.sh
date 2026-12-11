#!/bin/bash
# Batería completa de Insieme. Uso: BASE=http://localhost:8767 bash scripts/bateria.sh <carpeta del proyecto o copia> <carpeta de evidencia>
# El servidor debe ser scripts/servidor_pruebas.py (con `python3 -m http.server` las cargas en paralelo se cortan: ver evidencia/servidor_pruebas/CAUSA.md).
# Seis procesos como máximo (regla 10 de AI Projects): los tres recorridos de pantallas (Chromium, WebKit, Firefox) y tres carriles de pruebas
# de navegador, repartidos por duración medida. Las pruebas de Node van primero, en fila (15 s). Las `prueba_ola*_*.py` que existan se reparten
# solas entre los carriles. Si una prueba falla aquí, repítela sola antes de darla por rota: con seis navegadores a la vez la Mac va cargada.
cd "$1"; E="$2"; mkdir -p "$E"; R="$E/resumen.txt"; echo "batería · $(date '+%H:%M') · $BASE" > "$R"; T0=$SECONDS
una() { local n="$1"; shift; local t0=$SECONDS; nice -n 15 "$@" > "$E/$n.log" 2>&1; local c=$?; printf "%-30s exit %-3s %4ss · %s\n" "$n" "$c" "$((SECONDS-t0))" "$(grep -E '[0-9]+ (de|of) [0-9]+|estados medidos|comprobaciones|^ok ' "$E/$n.log" | tail -1 | cut -c1-90)" >> "$R"; }
for f in scripts/prueba_*.mjs scripts/verifica_votos.mjs; do una "$(basename "$f" .mjs)" node "$f"; done
for m in chromium webkit firefox; do ( MOTOR=$m una "responsivo_$m" python3 scripts/auditoria/barrido_responsivo.py "$E/responsivo_$m" ) & done
C1="prueba_auditoria_app prueba_ronda3 prueba_buscar_hotel prueba_gesto_dia prueba_boletos"
C2="prueba_defectos_revision estres prueba_flotantes pase_calidad prueba_datos_honestos"
C3="prueba_ronda_fable prueba_arranque_app prueba_ronda4 prueba_ronda5 prueba_pase_editorial prueba_nombre_acompanante prueba_quitar_plan prueba_viaje_en_calle"
i=0; for f in scripts/prueba_ola*_*.py; do [ -e "$f" ] || continue; n="$(basename "$f" .py)"; case "$n" in *integridad*) continue;; esac  # las de integridad piden la base local: se corren aparte
  case $((i % 3)) in 0) C1="$C1 $n";; 1) C2="$C2 $n";; 2) C3="$C3 $n";; esac; i=$((i+1)); done
carril() { for n in $1; do una "$n" python3 "scripts/$n.py"; done; }
( carril "$C1" ) & ( carril "$C2" ) &
( una barrido_temporal python3 scripts/auditoria/barrido_temporal.py "$E/temporal"; carril "$C3" ) &
wait
echo "fin $(date '+%H:%M') · $((SECONDS-T0)) s · con exit distinto de 0: $(grep -c -E 'exit [1-9]' "$R")" >> "$R"
