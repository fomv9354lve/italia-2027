#!/bin/bash
# La misma batería repartida en N copias completas del proyecto, cada una con su servidor y una prueba a la vez. Mismas pruebas y mismo criterio que bateria.sh.
# Uso: PARTES=3 bash scripts/bateria_partes.sh   (PUERTO0=8510). El resumen unido queda en .bateria/resumen.txt.
# Solo da VERDE si: cada parte acabó sin MAL, SIN_RESUMEN ni AVISO; la lista unida es EXACTAMENTE la lista completa (ninguna falta ni se repite); y el código
# de web/, supabase/ y scripts/ de esta carpeta no cambió mientras corría.
set -u
AQUI="$(cd "$(dirname "$0")/.." && pwd)"; cd "$AQUI"; N="${PARTES:-3}"; P0="${PUERTO0:-8510}"; E="$AQUI/.bateria"; mkdir -p "$E"; R="$E/resumen.txt"
V="$(grep -m1 -oE "const V = '[^']+'" web/sw.js | sed "s/.*= '//; s/'//")"; TMP="$(mktemp -d)"
huella() { find web supabase scripts -type f -not -path '*/__pycache__/*' -not -path '*/.temp/*' -print0 | sort -z | xargs -0 shasum | shasum | cut -d' ' -f1; }
H0="$(huella)"; echo "batería en $N partes · $(date '+%Y-%m-%d %H:%M') · sw=$V" > "$R.tmp"; rm -f "$R"; T0=$SECONDS
BASE=lista LISTA=1 bash scripts/bateria.sh "$AQUI" "$TMP/lista" >/dev/null; sed -n 's/^LISTA //p' "$TMP/lista/resumen.txt" | sort > "$TMP/todas"
pids=()
for i in $(seq 1 "$N"); do
  ( mkdir -p "$TMP/c$i"; cp -Rc "$AQUI/." "$TMP/c$i/"; cd "$TMP/c$i" || exit 9; PU=$((P0+i))
    nice -n 15 python3 scripts/servidor_pruebas.py $PU . >"$TMP/srv$i.log" 2>&1 & S=$!
    until curl -s -o /dev/null "http://localhost:$PU/web/"; do sleep .5; done
    PARTE="$i/$N" BASE="http://localhost:$PU" bash scripts/bateria.sh "$TMP/c$i" "$E/parte$i"; c=$?; kill $S; exit $c ) & pids+=($!)
done
MALO=0; for p in "${pids[@]}"; do wait "$p" || MALO=1; done
for i in $(seq 1 "$N"); do grep -E '^(OK|MAL|SIN_RESUMEN|AVISO)' "$E/parte$i/resumen.txt" >> "$R.tmp"; done
awk '/^(OK|MAL|SIN_RESUMEN)/{print $2}' "$R.tmp" | sort > "$TMP/corridas"
M="$(grep -cE '^(MAL|SIN_RESUMEN|AVISO)' "$R.tmp")"; EST=VERDE
[ "$M" = 0 ] && [ $MALO = 0 ] || EST=ROJO
[ -s "$TMP/todas" ] && cmp -s "$TMP/todas" "$TMP/corridas" || { EST=ROJO; echo "AVISO    la lista corrida no es la completa: $(diff "$TMP/todas" "$TMP/corridas" | tr '\n' ' ' | cut -c1-300)" >> "$R.tmp"; }
[ "$(huella)" = "$H0" ] || { EST=ROJO; echo "AVISO    el código cambió mientras corría la batería" >> "$R.tmp"; }
echo "fin $(date '+%H:%M') · $((SECONDS-T0)) s · $(wc -l < "$TMP/corridas" | tr -d ' ') pruebas · con problema: $M" >> "$R.tmp"
echo "RESULTADO: $EST · sw=$V · BASE=partes:$N" >> "$R.tmp"; mv "$R.tmp" "$R"; tail -2 "$R"; [ "$EST" = VERDE ]
