#!/bin/bash
# Auditoría · levanta el Supabase LOCAL de pruebas y corre la evidencia de servidor y de dos cuentas. Nada remoto, sin datos reales.
# Armado con los pasos que se corrieron a mano el 9-dic-2026 (pgTAP 578 de 578, contrato 19 de 19, dos cuentas por la interfaz 14 de 14).
# Requiere Docker (Colima) y las 7 imágenes de Supabase ya presentes: no descarga nada si se excluyen los servicios de abajo.
# Uso: bash scripts/auditoria/base_local.sh [carpeta_de_trabajo]   (por omisión, una copia en /tmp de docs/auditoria_2026-12-09/entorno_local)
set -u
REPO="$(cd "$(dirname "$0")/../.." && pwd)"; SB="${1:-${TMPDIR:-/tmp}/insieme_sblocal}"; DBC=supabase_db_insieme_ronda_app
E="$REPO/docs/auditoria_2026-12-09/evidencia/base_local"; mkdir -p "$E" "$SB"
[ -f "$SB/supabase/config.jsonc" ] || cp -R "$REPO/docs/auditoria_2026-12-09/entorno_local/supabase" "$SB/"
# Base limpia en cada corrida: pgTAP supone el esquema recién aplicado, sin semilla ni cuentas (si no, choca con datos previos).
( cd "$SB" && npx --yes supabase@3.5.0 stop --no-backup ) > /dev/null 2>&1
( cd "$SB" && nice -n 15 npx --yes supabase@3.5.0 start -x imgproxy,mailpit,studio,edge-runtime,logflare,vector,supavisor ) > "$E/arranque.log" 2>&1 || { echo "no arrancó: ver $E/arranque.log"; exit 1; }
psqlf() { docker exec -i -e PGOPTIONS='-c client_min_messages=warning' $DBC psql -U postgres -d postgres -X -q -v ON_ERROR_STOP=1; }
if [ "$(docker exec $DBC psql -U postgres -d postgres -At -c "select count(*) from information_schema.tables where table_schema='public'")" = "0" ]; then
  for f in schema.sql migraciones/2026-12-09_endurecer.sql migraciones/2026-12-09_funciones_codex.sql migraciones/2026-12-09_codex_sql.sql migraciones/2026-12-09_viaje.sql migraciones/2026-12-09_lugares_hotel.sql migraciones/2026-12-09_vigia_sin_fecha.sql migraciones/2026-12-09_lugares_reco.sql migraciones/2026-12-09_ola1_dia.sql migraciones/2026-12-09_ola1_gastos.sql migraciones/2026-12-09_ola1_integridad.sql migraciones/2026-12-09_ola1_pendientes.sql migraciones/2026-12-10_ola3_reabrir_ronda.sql migraciones/2026-12-10_plan_reservado_d.sql migraciones/2026-12-10_r9_i_reservas_docs.sql migraciones/2026-12-10_r9_m_seguridad_cuenta.sql migraciones/2026-12-10_r9_k_acuerdos_comer.sql migraciones/2026-12-10_r9_u_votos.sql migraciones/2026-12-10_r9_s_vuelta2b.sql migraciones/2026-12-10_r9_w_todo_trip.sql migraciones/2026-12-12_v53_dinero.sql migraciones/2026-12-12_v53_dinero_2.sql migraciones/2026-12-12_v53_ingest.sql migraciones/2026-12-12_v53_recos.sql migraciones/2026-12-12_v53_obs.sql migraciones/2026-12-12_v53_acuerdos_texto_en.sql migraciones/2026-12-22_vigia_cambios.sql; do
    psqlf < "$REPO/supabase/$f" || { echo "falló $f"; exit 1; }; done
  echo "create extension if not exists pgtap with schema extensions;" | psqlf
fi
# pgTAP. Cada archivo corre en su propia transacción con rollback (los de dblink, 07 a 10, confirman lo suyo: se corren con la migración YA confirmada, nunca dentro de una transacción abierta).
# Lo que supone cada prueba: 01 a 13 y privacidad_*: esquema recién aplicado, sin semilla ni cuentas ni candado de registro.
# 14_r9_acuerdos_comer: semilla y cuentas a@ y b@ ya vinculadas. 14_r9_seguridad_cuenta: la función del candado ya creada y su trigger aún sin crear.
: > "$E/pgtap_resumen.txt"
corre_pgtap() { n=$(basename "$1" .sql)
  docker exec -i -e PGOPTIONS='-c client_min_messages=warning -c lock_timeout=30s -c statement_timeout=300s' $DBC psql -U postgres -d postgres -X -At < "$1" > "$E/pgtap_$n.log" 2>&1
  printf "%-38s plan %-8s ok %-4s not ok %-3s errores %s\n" "$n" "$(grep -o -E '^1\.\.[0-9]+' "$E/pgtap_$n.log" | head -1)" "$(grep -c -E '^ok ' "$E/pgtap_$n.log")" "$(grep -c -E '^not ok ' "$E/pgtap_$n.log")" "$(grep -c ERROR "$E/pgtap_$n.log")" | tee -a "$E/pgtap_resumen.txt"; }
for f in "$REPO"/supabase/tests/database/*.sql; do case "$(basename "$f")" in 14_r9_acuerdos_comer.sql|14_r9_seguridad_cuenta.sql) continue;; esac; corre_pgtap "$f"; done
psqlf < "$REPO/scripts/fixtures/semilla_contrato_local.sql" > "$E/semilla.log" 2>&1
# Cuentas de prueba a@, b@ y c@ (c@ NO es miembro): se crean ANTES del candado de registro, que solo deja entrar a correos de miembros.
python3 - "$REPO" <<'PY'
import json, re, sys, urllib.request, urllib.error
anon = re.search(r"ANON = '([^']+)'", open(sys.argv[1] + '/scripts/prueba_contrato_local.py', encoding='utf-8').read()).group(1)
for e in ('a@prueba.local', 'b@prueba.local', 'c@prueba.local'):   # cuentas ficticias, solo en la base local
    r = urllib.request.Request('http://127.0.0.1:55421/auth/v1/signup', data=json.dumps({'email': e, 'password': 'clave-prueba-123'}).encode(), headers={'apikey': anon, 'content-type': 'application/json'})
    try: urllib.request.urlopen(r); print(e, 'creada')
    except urllib.error.HTTPError as x: print(e, 'ya existía o HTTP', x.code)
PY
docker exec $DBC psql -U postgres -d postgres -At -c "update auth.users set email_confirmed_at = coalesce(email_confirmed_at, now()) where email like '%@prueba.local'" > /dev/null
# a@ y b@ se ligan a su fila de miembros como lo hace la app al entrar (vincular_miembro); 14_r9_acuerdos_comer las supone ya ligadas.
python3 - "$REPO" <<'PY3'
import json, re, sys, urllib.request
anon = re.search(r"ANON = '([^']+)'", open(sys.argv[1] + '/scripts/prueba_contrato_local.py', encoding='utf-8').read()).group(1)
def pide(ruta, cuerpo, token=None):
    h = {'apikey': anon, 'content-type': 'application/json'}
    if token: h['Authorization'] = 'Bearer ' + token
    return json.load(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:55421' + ruta, data=json.dumps(cuerpo).encode(), headers=h)))
for e in ('a@prueba.local', 'b@prueba.local'):
    t = pide('/auth/v1/token?grant_type=password', {'email': e, 'password': 'clave-prueba-123'})['access_token']
    print(e, 'ligada como', pide('/rest/v1/rpc/vincular_miembro', {}, t))
PY3
corre_pgtap "$REPO/supabase/tests/database/14_r9_acuerdos_comer.sql"
# 14_r9_seguridad_cuenta necesita la función del candado y NO su trigger: se aplica la migración, se quita el trigger, se corre la prueba y se vuelve a aplicar.
psqlf < "$REPO/supabase/migraciones/2026-12-10_registro_solo_admitidos.sql" || { echo "falló el candado de registro"; exit 1; }
echo "drop trigger if exists t_registro_solo_admitidos on auth.users;" | psqlf
corre_pgtap "$REPO/supabase/tests/database/14_r9_seguridad_cuenta.sql"
# B04.2: el candado de registro (solo correos de miembros) va DESPUÉS de pgTAP y de crear a@, b@ y c@.
psqlf < "$REPO/supabase/migraciones/2026-12-10_registro_solo_admitidos.sql" || { echo "falló el candado de registro"; exit 1; }
# B04.2: un correo ajeno que NO existía (extrano@) intenta registrarse contra el candado: debe ser rechazado.
python3 - "$REPO" <<'PY2'
import json, re, sys, urllib.request, urllib.error
anon = re.search(r"ANON = '([^']+)'", open(sys.argv[1] + '/scripts/prueba_contrato_local.py', encoding='utf-8').read()).group(1)
r = urllib.request.Request('http://127.0.0.1:55421/auth/v1/signup', data=json.dumps({'email': 'extrano@prueba.local', 'password': 'clave-prueba-123'}).encode(), headers={'apikey': anon, 'content-type': 'application/json'})
try: urllib.request.urlopen(r); print('extrano@ se registró: EL CANDADO NO FUNCIONA')
except urllib.error.HTTPError as x: print('extrano@ rechazada por el candado (HTTP', x.code, ')')
PY2
# Las dos de navegador van UNA POR UNA (dos Playwright a la vez se tiran entre sí).
nice -n 15 python3 "$REPO/scripts/prueba_contrato_local.py" "$REPO" > "$E/contrato_dos_cuentas.log" 2>&1; echo "contrato: exit $? · $(tail -1 "$E/contrato_dos_cuentas.log")"
nice -n 15 python3 "$REPO/scripts/prueba_dos_cuentas_ui.py" "$REPO" > "$E/dos_cuentas_ui.log" 2>&1; echo "dos cuentas por la interfaz: exit $? · $(tail -1 "$E/dos_cuentas_ui.log")"
# Las pruebas de navegador deciden la cena de la semilla y firman acuerdos: se deja la base como nació (slot abierto, sin votos ni firmas) para quien corra la suite después
# (prueba_r9_base_local.py T06 supone el slot d03-cena abierto).
docker exec -i $DBC psql -U postgres -d postgres -At -q > /dev/null <<'SQL'
set session_replication_role = replica;
delete from public.votos_enviados; delete from public.votos; delete from public.aprobaciones;
update public.slots set estado = 'abierto', elegido = null, decidido_por = null, decidido_en = null, desbloqueo = '{}', ronda = 1 where id = 'd03-cena';
set session_replication_role = origin;
update public.acuerdos set version = version;
SQL
echo "Para apagar: (cd \"$SB\" && npx --yes supabase@3.5.0 stop)"
