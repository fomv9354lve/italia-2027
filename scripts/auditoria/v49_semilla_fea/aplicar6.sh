#!/bin/bash
# Aplica las seis migraciones de la candidata en el orden pedido; para en el primer error. REPETIR=1: repite el bloque (activa la variable que salta la guarda de r9_k).
C=/private/tmp/claude-501/s/219961583740/scratchpad/r9/s_vuelta6b
OPC='-c client_min_messages=warning'; [ "${REPETIR:-}" = 1 ] && OPC="$OPC -c insieme.repetir_bloque=si"
for m in ${ORDEN:-r9_i_reservas_docs r9_m_seguridad_cuenta r9_k_acuerdos_comer r9_u_votos r9_s_vuelta2b r9_w_todo_trip}; do
  s=$(date +%s%N); out=$(docker exec -i -e PGOPTIONS="$OPC" supabase_db_insieme_ronda_app psql -U postgres -d postgres -X -q -v ON_ERROR_STOP=1 < $C/supabase/migraciones/2026-12-10_$m.sql 2>&1); rc=$?
  echo "$m rc=$rc $(( ($(date +%s%N)-s)/1000000 ))ms $out"; [ $rc = 0 ] || exit 1
done
