#!/bin/bash
# psql en la base local; uso: q.sh "sql"  o  q.sh < archivo
if [ $# -gt 0 ]; then docker exec -i supabase_db_insieme_ronda_app psql -U postgres -d postgres -X -At -c "$1"; else docker exec -i supabase_db_insieme_ronda_app psql -U postgres -d postgres -X -At; fi
