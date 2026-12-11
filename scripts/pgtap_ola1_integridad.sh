#!/bin/bash
# Corre los pgTAP de supabase/tests/database contra la base LOCAL con las tablas de public vacías DENTRO de la transacción de
# cada prueba (TRUNCATE ... CASCADE y luego el archivo; su ROLLBACK final deshace todo). Así la semilla del contrato no choca
# con los datos de prueba (llaves repetidas). Las que abren otras sesiones con dblink (07 a 10) corren sin vaciar. No toca el proyecto real. Uso: bash scripts/pgtap_ola1_integridad.sh [archivos...]
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"; D=supabase_db_insieme_ronda_app
TABLAS=$(docker exec $D psql -U postgres -d postgres -At -c "select string_agg(format('public.%I', tablename), ', ') from pg_tables where schemaname = 'public'")
ARCH=("$@"); [ ${#ARCH[@]} -eq 0 ] && ARCH=("$RAIZ"/supabase/tests/database/*.sql)
tot=0; mal=0
for f in "${ARCH[@]}"; do
  # Las que abren otras sesiones (dblink) no pueden ir con TRUNCATE sin confirmar: esas sesiones esperarían el candado. Van tal cual.
  if [[ "$(basename "$f")" =~ ^(0[789]|10)_ ]]; then pre=""; else pre="begin; truncate $TABLAS cascade;"; fi
  r=$( { echo "$pre"; cat "$f"; } | timeout 240 docker exec -i $D psql -U postgres -d postgres -X -At 2>&1)
  o=$(echo "$r" | grep -c '^ok'); n=$(echo "$r" | grep -c '^not ok'); p=$(echo "$r" | grep -m1 '^1\.\.' | cut -c4-)
  tot=$((tot+o)); [ "$o" != "$p" ] && mal=$((mal+1))
  echo "$(basename "$f"): $o de $p$( [ "$n" != 0 ] && echo " ($n not ok)")$(echo "$r" | grep -m1 '^ERROR' | sed 's/^/ · /')"
done
echo "total ok: $tot · archivos incompletos: $mal"
