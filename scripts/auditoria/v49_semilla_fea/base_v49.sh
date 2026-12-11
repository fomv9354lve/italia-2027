#!/bin/bash
# Revisión final: levanta la base local VACÍA y le aplica el esquema de la v49 publicada (no la candidata), como la base real.
# Uso: bash base_v49.sh [con_reabrir]   (con_reabrir=1 incluye 2026-12-10_ola3_reabrir_ronda.sql)
set -u
V49="/Users/kreniq/Desktop/KRENIQ/AI Projects/04. Herramientas/viaje-italia-2027"; SB=/private/tmp/claude-501/s/219961583740/scratchpad/r9/q_sb; DBC=supabase_db_insieme_ronda_app
CON_REABRIR="${1:-1}"
( cd "$SB" && npx --yes supabase@3.5.0 stop --no-backup ) > /dev/null 2>&1
( cd "$SB" && nice -n 15 npx --yes supabase@3.5.0 start -x imgproxy,mailpit,studio,edge-runtime,logflare,vector,supavisor ) > /private/tmp/claude-501/s/219961583740/scratchpad/r9/s_vuelta6b_logs/arranque.log 2>&1 || { echo no arranco; exit 1; }
psqlf() { docker exec -i -e PGOPTIONS='-c client_min_messages=warning' $DBC psql -U postgres -d postgres -X -q -v ON_ERROR_STOP=1; }
L="schema.sql migraciones/2026-12-09_endurecer.sql migraciones/2026-12-09_funciones_codex.sql migraciones/2026-12-09_codex_sql.sql migraciones/2026-12-09_viaje.sql migraciones/2026-12-09_lugares_hotel.sql migraciones/2026-12-09_vigia_sin_fecha.sql migraciones/2026-12-09_lugares_reco.sql migraciones/2026-12-09_ola1_dia.sql migraciones/2026-12-09_ola1_gastos.sql migraciones/2026-12-09_ola1_integridad.sql migraciones/2026-12-09_ola1_pendientes.sql"
[ "$CON_REABRIR" = 1 ] && L="$L migraciones/2026-12-10_ola3_reabrir_ronda.sql"
L="$L migraciones/2026-12-10_plan_reservado_d.sql"
# schema.sql v49 falla en base vacía sin el esquema private (lo dice la candidata): se crea antes.
echo "create schema if not exists private;" | psqlf
for f in $L; do psqlf < "$V49/supabase/$f" || { echo "fallo $f"; exit 1; }; done
for f in 2_lugares_nuevos.sql 3_comida_verificada.sql 4_registro_solo_admitidos.sql 5_comer.sql 5_comer2.sql 6_cierres_texto.sql; do psqlf < "$V49/datos/aplicar/$f" > /dev/null || { echo "fallo datos $f"; exit 1; }; done
echo "create extension if not exists pgtap with schema extensions; create extension if not exists dblink with schema extensions;" | psqlf
echo "base v49 lista (con_reabrir=$CON_REABRIR)"
