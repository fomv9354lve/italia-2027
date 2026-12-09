#!/bin/bash
# Guarda las llaves del asistente como secretos del proyecto Supabase «insieme».
# Las pega el organizador en esta ventana: no se ven al pegarlas, no quedan en disco, en el historial ni en el repo,
# y la sesión de Claude no las ve (AGENTS.md, regla 3). Se puede volver a correr para cambiar una llave.
# 9-dic: Anthropic primero (crédito promocional de 200 USD/mes del plan Ultra, auto-recarga apagada: sin cargos);
# Gemini nivel gratis como respaldo (solo preguntas y datos públicos, nunca correos ni nombres).
# Google Maps (Places) ya no: pide facturación con tarjeta; la app usa OpenStreetMap.
REF=iocoxsgjfnqkmfogwadz
cd "$(dirname "$0")/.." || exit 1
echo "Insieme · guardar llaves del asistente en Supabase (proyecto $REF)"
PUESTAS=""

poner() { # nombre_secreto, inicio_esperado, de_dónde_sacarla
  local nombre="$1" inicio="$2" donde="$3" K=""
  echo; echo "== $nombre =="; echo "Cópiala de: $donde"
  # Si ya está copiada, se toma del portapapeles (sin mostrarla) y después se borra del portapapeles.
  K="$(pbpaste 2>/dev/null | tr -d '[:space:]')"
  [ ${#K} -ge 20 ] || K="__vacio__"   # portapapeles vacío o corto: no se ofrece
  case "$K" in
    "$inicio"*) read -rp "Encontré una llave que empieza con «${inicio}» en tu portapapeles. SOLO da Enter (no pegues nada) para usarla, o escribe «no»: " R
                if [ "$R" != "no" ]; then
                  if npx supabase secrets set "$nombre=$K" --remote="$REF" --yes; then echo "✓ $nombre guardada."; PUESTAS="$PUESTAS $nombre"; printf '' | pbcopy; else echo "✗ No se guardó $nombre; avísale a Claude."; fi
                  unset K; return
                fi ;;
  esac
  K=""
  while :; do
    read -rsp "Pega la llave y da Enter (no se verá nada al pegar; escribe «saltar» para dejarla): " K; echo
    if [ "$K" = "saltar" ]; then echo "Saltada."; return; fi
    case "$K" in
      "") echo "No llegó nada; vuelve a pegarla." ;;
      "$inicio"*) [ ${#K} -ge 20 ] && break; echo "Eso es muy corto para ser una llave; vuelve a copiarla." ;;
      *) echo "Eso no empieza con «${inicio}»; revisa que copiaste la llave correcta." ;;
    esac
  done
  if npx supabase secrets set "$nombre=$K" --remote="$REF" --yes; then echo "✓ $nombre guardada."; PUESTAS="$PUESTAS $nombre"; else echo "✗ No se guardó $nombre; avísale a Claude."; fi
  unset K
}

poner ANTHROPIC_API_KEY "sk-ant-" "platform.claude.com → API keys → «Create key» (solo se muestra al crearla)"
poner GEMINI_API_KEY "" "aistudio.google.com → API keys → el ícono de copiar junto a la llave"

# Qué proveedor usa el asistente (no es secreto): Anthropic si está; Gemini gratis de respaldo.
case "$PUESTAS" in
  *ANTHROPIC_API_KEY*GEMINI_API_KEY*) CONF="MODELO_PROVEEDOR=anthropic MODELO_RESPALDO=gemini MODELO_NIVEL_RESPALDO=gratis" ;;
  *ANTHROPIC_API_KEY*) CONF="MODELO_PROVEEDOR=anthropic" ;;
  *GEMINI_API_KEY*) CONF="MODELO_PROVEEDOR=gemini MODELO_NIVEL=gratis" ;;
  *) CONF="" ;;
esac
if [ -n "$CONF" ]; then npx supabase secrets set $CONF --remote="$REF" --yes && echo "✓ Asistente configurado: $CONF"; fi
echo; echo "Listo. Puedes cerrar esta ventana; Claude verifica solo que existan, sin ver los valores."
