#!/bin/bash
# Auditoría · corre TODO, una cosa a la vez (dos Playwright juntos se tiran), y deja un resumen fechado.
# Uso: bash scripts/auditoria/correr_todo.sh <etiqueta> [--sin-base]   → docs/auditoria_2026-12-09/evidencia/corrida_<etiqueta>/resumen.txt
# Requiere el servidor en la raíz (python3 -m http.server 8728). No editar web/ mientras corre.
set -u
REPO="$(cd "$(dirname "$0")/../.." && pwd)"; cd "$REPO"; ET="${1:?falta etiqueta}"; E="docs/auditoria_2026-12-09/evidencia/corrida_$ET"; mkdir -p "$E"; R="$E/resumen.txt"
echo "corrida $ET · $(date '+%Y-%m-%d %H:%M') · $(git rev-parse --short HEAD 2>/dev/null) + cambios locales: $(git status --porcelain -- web supabase scripts 2>/dev/null | wc -l | tr -d ' ') archivos" > "$R"
tope() { perl -e 'alarm shift; exec @ARGV' "$@"; }
una() { # nombre, segundos, comando...
  local n="$1" s="$2"; shift 2; local t0=$SECONDS; nice -n 15 perl -e 'alarm shift; exec @ARGV' "$s" "$@" > "$E/$n.log" 2>&1; local c=$?
  printf "%-30s exit %-3s %4ss · %s\n" "$n" "$c" "$((SECONDS-t0))" "$(grep -E '[0-9]+ (de|of|/) ?[0-9]+|PASS|pasaron|passed|accessibility|best-practices' "$E/$n.log" | tail -1 | cut -c1-110)" | tee -a "$R"; }
echo "--- lógica (Node)" >> "$R"
for f in scripts/prueba_*.mjs scripts/verifica_votos.mjs; do una "$(basename "$f" .mjs)" 240 node "$f"; done
echo "--- navegador (Chromium, demo o servidor simulado)" >> "$R"
for n in prueba_p9_seguridad_cuenta prueba_arranque_app prueba_auditoria_app prueba_boletos prueba_buscar_hotel prueba_datos_honestos prueba_defectos_revision prueba_flotantes prueba_quitar_plan prueba_gesto_dia prueba_nombre_acompanante prueba_viaje_en_calle pase_calidad estres; do una "$n" 900 python3 "scripts/$n.py"; done
echo "--- barridos de la auditoría" >> "$R"
una barrido_siembra 300 python3 scripts/auditoria/barrido_siembra.py
una barrido_responsivo 900 python3 scripts/auditoria/barrido_responsivo.py "$E/responsivo"
una barrido_temporal 600 python3 scripts/auditoria/barrido_temporal.py "$E/temporal"
una hipotesis 600 python3 scripts/auditoria/hipotesis.py "$E/hipotesis"
echo "--- Lighthouse (teléfono, accesibilidad y buenas prácticas)" >> "$R"
OUT="$REPO/$E/lighthouse.json" una lighthouse 300 bash scripts/lighthouse.sh
if [ "${2:-}" != "--sin-base" ]; then echo "--- base local (pgTAP, contrato, dos cuentas)" >> "$R"; una base_local 1500 bash scripts/auditoria/base_local.sh
  grep -h -E "^([0-9]{2}_|privacidad_)|exit" "$E/base_local.log" | tail -24 >> "$R"; (cd "${TMPDIR:-/tmp}/insieme_sblocal" 2>/dev/null && npx --yes supabase@3.5.0 stop > /dev/null 2>&1); fi
echo "fin $(date '+%H:%M') · con exit distinto de 0: $(grep -c -E 'exit [1-9]' "$R")" >> "$R"
