#!/bin/zsh
# Despliegue de supabase/migraciones a la base de Insieme, con ensayo previo sobre una COPIA LOCAL.
#
#   scripts/desplegar.sh                               ENSAYO (por omisión). No escribe nada remoto:
#        1. copia roles, esquema y datos de la base real (supabase db dump --remote, CLI ya autenticado) a $ENSAYO,
#           FUERA del repo (tiene datos personales); al terminar la borra (salvo --conservar-copia);
#        2. la restaura en el Supabase local del ensayo (proyecto $SB, contenedor $DBC; tiene que estar arriba);
#        3. aplica en orden y SOLO lo que falte: endurecer → funciones_codex → codex_sql → viaje → datos/viaje_fila.sql;
#        4. comprueba conteos antes = después, la fila de viaje, que anon no lee nada, el miembro osv y vincular_miembro
#           (con un usuario de prueba con su correo, en una transacción que se deshace) y que las funciones viejas ya no existen.
#   scripts/desplegar.sh --aplicar --confirmo-organizador  Lo mismo contra la base REAL: primero un respaldo (dump) en $RESPALDO,
#        luego cada archivo pendiente en su transacción (supabase db query --remote -f), deteniéndose al primer error.
#        Solo con OK directo del organizador (AGENTS.md, regla 3).
#
# Variables opcionales: INSIEME_SCRATCH (carpeta de trabajo fuera del repo), INSIEME_SB (proyecto local), INSIEME_DB_CONTAINER.
set -u
setopt pipefail

REF=iocoxsgjfnqkmfogwadz
CLI=(npx --yes supabase@3.5.0)
REPO=${0:A:h:h}
MIG=$REPO/supabase/migraciones
FILA=$REPO/datos/viaje_fila.sql
SCR=${INSIEME_SCRATCH:-/private/tmp/claude-501/s/189346156768/scratchpad}
SB=${INSIEME_SB:-$SCR/sb}
DBC=${INSIEME_DB_CONTAINER:-supabase_db_sb}
# Las órdenes --remote corren desde $SB: con el enlace del repo (supabase/.temp) el CLI intenta la conexión directa por IPv6,
# que esta red no tiene; desde $SB usa el rol de acceso temporal del CLI (vía API, IPv4).
REMOTO=(--workdir $SB --remote=$REF)
ENSAYO=$SCR/ensayo
RESPALDO=$SCR/respaldo_$(date +%Y%m%d_%H%M%S)
PASOS=(endurecer funciones_codex codex_sql viaje viaje_fila)
typeset -A ARCHIVO=(endurecer $MIG/2026-12-09_endurecer.sql funciones_codex $MIG/2026-12-09_funciones_codex.sql
                    codex_sql $MIG/2026-12-09_codex_sql.sql viaje $MIG/2026-12-09_viaje.sql viaje_fila $FILA)
# Marca de que el paso ya está en la base (lo más nuevo que agrega cada archivo).
typeset -A HECHO=(
  endurecer "to_regprocedure('private.registrar()') is not null and to_regprocedure('private.mi_rol()') is not null"
  funciones_codex "to_regclass('public.por_confirmar') is not null and to_regprocedure('private.ingresar_reserva(text,jsonb)') is not null"
  codex_sql "to_regprocedure('public.ingresar_pago_verificado(text,jsonb)') is not null and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'slots' and column_name = 'decidido_en')"
  viaje "to_regclass('public.viaje') is not null"
  viaje_fila "to_regclass('public.viaje') is not null and (xpath('/row/n/text()', query_to_xml('select count(*) as n from public.viaje', false, true, '')))[1]::text::int > 0")
# ARQ-11 (v53): orden COMPLETO de las migraciones (el de scripts/auditoria/base_local.sh, que arma la base de las pruebas pgTAP), después de schema.sql.
# Este guion solo sabe APLICAR los cinco PASOS de arriba (con su marca de «ya está»); el resto ya está en la base de producción y se aplicó a mano.
# Aquí solo se LISTA y se VERIFICA: si falta un archivo de la lista, o hay en supabase/migraciones/ uno que no está en la lista, el guion se detiene
# con un mensaje claro (así una migración nueva no queda fuera del orden sin que nadie lo note: añádela a esta lista y a base_local.sh).
# 2026-12-09_aplicar_pendiente.sql no entra: son bloques que ya trae schema.sql (quedó como parche de la base real del 9-dic).
ORDEN=(2026-12-09_endurecer 2026-12-09_funciones_codex 2026-12-09_codex_sql 2026-12-09_viaje 2026-12-09_lugares_hotel 2026-12-09_vigia_sin_fecha
       2026-12-09_lugares_reco 2026-12-09_ola1_dia 2026-12-09_ola1_gastos 2026-12-09_ola1_integridad 2026-12-09_ola1_pendientes
       2026-12-10_ola3_reabrir_ronda 2026-12-10_plan_reservado_d 2026-12-10_r9_i_reservas_docs 2026-12-10_r9_m_seguridad_cuenta
       2026-12-10_r9_k_acuerdos_comer 2026-12-10_r9_u_votos 2026-12-10_r9_s_vuelta2b 2026-12-10_r9_w_todo_trip 2026-12-10_registro_solo_admitidos
       2026-12-12_v53_dinero 2026-12-12_v53_dinero_2 2026-12-12_v53_ingest 2026-12-12_v53_recos 2026-12-12_v53_obs 2026-12-12_v53_acuerdos_texto_en
       2026-12-22_vigia_cambios)
EXCLUIDAS=(2026-12-09_aplicar_pendiente)
TABLAS=(plan tareas lugares evidencias slots candidatas)
typeset -A ESPERADO=(plan 62 tareas 11 lugares 134 evidencias 377 slots 41 candidatas 255)
VIEJAS=('public.mi_token()' 'public.ingresar_pago(text,jsonb)' 'public.reemplazar_evidencias(text,text[],jsonb)'
        'public.reemplazar_evidencias_fuentes(text,text[],jsonb)' 'public.aprobar_acuerdo(text,boolean)' 'public.cuota_consumir(text,integer,integer)'
        'public.vigia_aplicar(text,jsonb,text[],timestamp with time zone,integer)' 'public.voto_no_tras_enviar()' 'public.enviar_exige_voto()'
        'public.candado_slot()' 'public.voto_enviado(text,text)' 'public.slot_abierto(text)' 'private.voto_no_tras_enviar()'
        'private.enviar_exige_voto()' 'private.candado_slot()' 'private.voto_enviado(text,text)' 'private.slot_abierto(text)')

modo=ensayo; conservar=0
for a in "$@"; do
  case $a in
    --aplicar) modo=aplicar_pedido ;;
    --confirmo-organizador) [[ $modo == aplicar_pedido ]] && modo=aplicar ;;
    --conservar-copia) conservar=1 ;;
    *) echo "Uso: $0 [--conservar-copia] | --aplicar --confirmo-organizador"; exit 2 ;;
  esac
done
[[ $modo == aplicar_pedido ]] && { echo "--aplicar exige también --confirmo-organizador (OK directo del organizador)."; exit 2; }

falla() { echo "ERROR: $*"; exit 1; }
for p in $PASOS; do [[ -f ${ARCHIVO[$p]} ]] || falla "falta ${ARCHIVO[$p]}"; done
# ARQ-11: la lista ORDEN y la carpeta tienen que coincidir.
for m in $ORDEN; do [[ -f $MIG/$m.sql ]] || falla "ORDEN lista $m.sql y no existe en supabase/migraciones/"; done
for f in $MIG/*.sql(N); do n=${f:t:r}; [[ ${ORDEN[(Ie)$n]} -gt 0 || ${EXCLUIDAS[(Ie)$n]} -gt 0 ]] || falla "supabase/migraciones/$n.sql no está en ORDEN ni en EXCLUIDAS: añádelo en el lugar que le toca (y a scripts/auditoria/base_local.sh)"; done
echo "Migraciones (orden completo; este guion aplica solo las marcadas *):"
i=0; for m in $ORDEN; do i=$((i+1)); s=" "; for p in $PASOS; do [[ ${ARCHIVO[$p]:t:r} == $m ]] && s="*"; done; printf "  %2d %s %s\n" $i $s $m; done
grep -qiE '^insert into public\.viaje' $FILA || falla "$FILA no es la fila de public.viaje"

# ---- Acceso a la base destino ----
# Ensayo: psql dentro del contenedor local. Real: supabase db query --remote (CLI autenticado; consultas de solo lectura con --read-only).
valor() {   # valor "<sql de una columna, una fila>"
  if [[ $modo == ensayo ]]; then
    docker exec -i $DBC psql -U postgres -d postgres -X -At -v ON_ERROR_STOP=1 -c "$1"
  else
    (cd $SB && $CLI db query $REMOTO --read-only -o json "$1") 2>/dev/null | python3 -c 'import json,sys; d=json.load(sys.stdin); r=d.get("rows") or [{}]; v=list(r[0].values()); print("" if not v or v[0] is None else (str(v[0]).lower() if isinstance(v[0], bool) else v[0]))'
  fi
}
aplicar_archivo() {   # cada archivo en su transacción (los de migraciones traen su begin/commit; la fila es una sola sentencia)
  if [[ $modo == ensayo ]]; then
    docker exec -i -e PGOPTIONS='-c client_min_messages=warning' $DBC psql -U postgres -d postgres -X -q -v ON_ERROR_STOP=1 < "$1"
  else
    (cd $SB && $CLI db query $REMOTO --yes -f "$1")
  fi
}
conteos() { local t; for t in $TABLAS; do print -n "$t=$(valor "select count(*) from public.$t") "; done; print; }

# ---- 1. Copia de la base real (ensayo) o respaldo (aplicar) ----
intenta() {   # la conexión del CLI a veces elige IPv6 y falla (DbConfigIpv6Error): hasta 3 intentos (solo lectura)
  local i; for i in 1 2 3; do "$@" && return 0; echo "   (intento $i falló; se reintenta)"; sleep 5; done; return 1
}
volcar() {   # volcar <carpeta>
  mkdir -p "$1" && chmod 700 "$1"
  intenta zsh -c "cd ${(q)SB} && nice -n 15 ${CLI[*]} db dump ${REMOTO[*]} --role-only -f ${(q)1}/roles.sql" || return 1
  intenta zsh -c "cd ${(q)SB} && nice -n 15 ${CLI[*]} db dump ${REMOTO[*]} -f ${(q)1}/esquema.sql" || return 1
  intenta zsh -c "cd ${(q)SB} && nice -n 15 ${CLI[*]} db dump ${REMOTO[*]} --data-only --use-copy -f ${(q)1}/datos.sql" || return 1
  chmod 600 "$1"/*.sql
}
if [[ $modo == ensayo ]]; then
  [[ $conservar == 1 ]] || trap 'rm -rf "$ENSAYO"; echo "Copia de la base real borrada ($ENSAYO)."' EXIT
  docker ps --format '{{.Names}}' | grep -qx $DBC || falla "el Supabase local del ensayo ($DBC) no está arriba: (cd $SB && supabase start)"
  echo "== 1. Copia de la base real → $ENSAYO (fuera del repo)"
  volcar $ENSAYO || falla "no se pudo copiar la base real"
  echo "== 2. Restaurar la copia en el Supabase local ($DBC)"
  (cd $SB && nice -n 15 $CLI db reset --workdir $SB >/dev/null 2>&1) || falla "db reset local"
  # Datos: public completo y auth.users/identities (para el miembro); el resto de auth y storage no hace falta para el ensayo.
  { cat $ENSAYO/roles.sql $ENSAYO/esquema.sql; echo 'set session_replication_role = replica;'
    awk '/^COPY / { k = ($2 ~ /^"public"\./ || $2 == "\"auth\".\"users\"" || $2 == "\"auth\".\"identities\""); if (k) print; b = 1; next }
         b { if (k) print; if ($0 == "\\.") b = 0; next }
         /^SELECT pg_catalog.setval\(/ { if ($0 ~ /"public"\./) print; next }
         /^SET / { print }' $ENSAYO/datos.sql
  } | docker exec -i $DBC psql -U supabase_admin -d postgres -X -q -1 -v ON_ERROR_STOP=1 >/dev/null || falla "restaurar la copia"
else
  echo "== 1. Respaldo de la base real → $RESPALDO"
  volcar $RESPALDO || falla "no se pudo respaldar la base real: no se aplica nada"
fi

# ---- 2. Antes ----
antes=$(conteos); echo "Conteos antes:   $antes"
for t in $TABLAS; do [[ " $antes" == *" $t=${ESPERADO[$t]} "* ]] || echo "AVISO: $t no tiene ${ESPERADO[$t]} filas antes (la base real cambió desde el 9-dic)"; done

# ---- 3. Aplicar solo lo que falte, en orden ----
echo "== 3. Migraciones ($modo)"
for p in $PASOS; do
  if [[ $(valor "select (${HECHO[$p]})::text") == true ]]; then echo "   $p: ya estaba, se salta"; continue; fi
  echo "   $p: aplicando ${ARCHIVO[$p]:t}"
  aplicar_archivo ${ARCHIVO[$p]} >/dev/null || falla "$p falló: se detiene aquí (lo anterior quedó aplicado; este archivo no, va en su transacción)"
  [[ $(valor "select (${HECHO[$p]})::text") == true ]] || falla "$p corrió pero su marca no aparece"
done

# ---- 4. Comprobaciones ----
echo "== 4. Comprobaciones"
mal=0
ok() { echo "   ok  - $1"; }
no() { echo "   MAL - $1"; mal=1; }
despues=$(conteos); echo "   Conteos después: $despues"
[[ $antes == $despues ]] && ok "conteos iguales antes y después" || no "los conteos cambiaron"
[[ $(valor "select count(*) from public.viaje") == 1 ]] && ok "la fila de viaje existe" || no "falta la fila de viaje"
# anon: ninguna tabla de public con SELECT para anon que RLS deje ver (políticas para anon o public, o sin RLS).
expuestas=$(valor "select coalesce(string_agg(c.relname, ','), '') from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind in ('r','p','v','m') and has_table_privilege('anon', c.oid, 'SELECT')
    and (not c.relrowsecurity or exists (select 1 from pg_policy p where p.polrelid = c.oid and (0 = any(p.polroles) or 'anon'::regrole = any(p.polroles))))")
[[ -z $expuestas ]] && ok "anon: ninguna tabla expuesta por permisos y políticas" || no "anon podría leer: $expuestas"
if [[ $modo == ensayo ]]; then   # además, leer de verdad como anon
  vistas=$(docker exec -i $DBC psql -U postgres -d postgres -X -At -q -v ON_ERROR_STOP=1 <<'SQL' | tail -1
begin;
create function pg_temp.visibles() returns bigint language plpgsql as $f$
declare t text; n bigint; total bigint := 0;
begin
  for t in select c.relname from pg_class c join pg_namespace s on s.oid = c.relnamespace where s.nspname = 'public' and c.relkind in ('r','p','v','m') loop
    begin execute format('select count(*) from public.%I', t) into n; total := total + n;
    exception when insufficient_privilege then null; end;
  end loop;
  return total;
end $f$;
set local role anon;
select pg_temp.visibles();
rollback;
SQL
)
  [[ $vistas == 0 ]] && ok "anon lee 0 filas en todas las tablas de public" || no "anon ve $vistas filas"
fi
[[ $(valor "select string_agg(rol, ',') from public.miembros") == osv ]] && ok "el único miembro, osv, sigue ahí" || no "miembros no es solo osv"
if [[ $modo == ensayo ]]; then   # vincular con un usuario de prueba con su correo (se deshace)
  vinc=$(docker exec -i $DBC psql -U postgres -d postgres -X -At -q -v ON_ERROR_STOP=1 <<'SQL' | tail -2 | paste -sd'|' -
begin;
update public.miembros set user_id = null where rol = 'osv';
delete from auth.identities where user_id in (select u.id from auth.users u join public.miembros m on lower(u.email) = lower(m.email));
delete from auth.users where lower(email) in (select lower(email) from public.miembros);
insert into auth.users (id, email, email_confirmed_at) select '00000000-0000-4000-8000-00000000e5a1', m.email, now() from public.miembros m where m.rol = 'osv';
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000e5a1","role":"authenticated"}', true);
set local role authenticated;
select public.vincular_miembro();
select count(*) from public.slots;   -- otra sentencia: ya con el vínculo hecho
rollback;
SQL
)
  [[ $vinc == osv\|* && ${vinc#*|} != 0 ]] && ok "vincular_miembro vincula a osv (usuario de prueba con su correo) y luego lee los datos" || no "vincular_miembro: $vinc"
else
  [[ $(valor "select has_function_privilege('authenticated', 'public.vincular_miembro()', 'EXECUTE')::text") == true ]] \
    && ok "vincular_miembro existe y la app la puede llamar (la prueba con usuario simulado solo corre en el ensayo)" || no "vincular_miembro"
fi
quedan=""
for f in $VIEJAS; do [[ $(valor "select (to_regprocedure('$f') is not null)::text") == true ]] && quedan="$quedan $f"; done
[[ -z $quedan ]] && ok "las funciones viejas eliminadas ya no existen" || no "siguen existiendo:$quedan"

if [[ $mal == 0 ]]; then echo "RESULTADO ($modo): todo bien"; else echo "RESULTADO ($modo): hay comprobaciones MAL"; fi
[[ $modo == aplicar ]] && echo "Respaldo previo: $RESPALDO (tiene datos personales: borrarlo cuando ya no haga falta)"
exit $mal
