#!/bin/bash
# Guarda las llaves del asistente como secretos del proyecto Supabase «insieme».
# Las pega el organizador en esta ventana: no se ven al pegarlas, no quedan en disco, en el historial ni en el repo,
# y la sesión de Claude no las ve (AGENTS.md, regla 3). Se puede volver a correr para cambiar una llave.
# 9-dic: Anthropic primero (crédito promocional de 200 USD/mes del plan Ultra, auto-recarga apagada: sin cargos);
# Gemini nivel gratis como respaldo. OJO: en el nivel gratis el proveedor puede usar lo que recibe, y al chat del asistente sale la pregunta Y el itinerario que lee
# (actividades con hora y lugar, traslados, hoteles con su dirección, tareas, pagos, saldo, presupuesto y lugares guardados), no solo la pregunta; nunca salen correos,
# imágenes ni los nombres, correos e ids de las personas (solo el rol osv/lau). Decisión del dueño pendiente: si el asistente debe usar el nivel gratis (USOS_GRATIS en modelo.js).
# LiteAPI (hoteles) es opcional y va solo con la llave de pruebas («sandbox»). Google (Places y Routes) se descartó el 9-dic:
# su licencia no permite usarlo con el mapa de la app; la app sigue con OpenStreetMap y tiempos estimados.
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

# Una llave a la vez: así una llave copiada no puede acabar guardada con el nombre de otra.
echo; echo "¿Qué llave vas a poner?"; echo "  1) Anthropic (asistente)"; echo "  2) Gemini (respaldo gratis del asistente)"; echo "  3) LiteAPI (precios de hoteles, llave de pruebas)"
read -rp "Escribe el número y da Enter: " CUAL
case "$CUAL" in
  1) poner ANTHROPIC_API_KEY "sk-ant-" "platform.claude.com → API keys → «Create key» (solo se muestra al crearla)" ;;
  2) poner GEMINI_API_KEY "" "aistudio.google.com → API keys → el ícono de copiar junto a la llave" ;;
  3) poner LITEAPI_KEY "sand_" "connect.nuitee.com → API & Developer → API Keys → pestaña «Sandbox» → botón de copiar (solo la de pruebas: empieza con sand_; la de producción no se acepta)" ;;
  *) echo "No entendí «${CUAL}». Cierra esta ventana y vuelve a abrir el archivo."; exit 1 ;;
esac

# Qué proveedor usa el asistente (no es secreto): Anthropic si está; Gemini gratis de respaldo.
case "$PUESTAS" in
  *ANTHROPIC_API_KEY*GEMINI_API_KEY*) CONF="MODELO_PROVEEDOR=anthropic MODELO_RESPALDO=gemini MODELO_NIVEL_RESPALDO=gratis" ;;
  *ANTHROPIC_API_KEY*) CONF="MODELO_PROVEEDOR=anthropic" ;;
  *GEMINI_API_KEY*) CONF="MODELO_PROVEEDOR=gemini MODELO_NIVEL=gratis" ;;
  *) CONF="" ;;
esac
if [ -n "$CONF" ]; then npx supabase secrets set $CONF --remote="$REF" --yes && echo "✓ Asistente configurado: $CONF"; fi
echo; echo "Listo. Puedes cerrar esta ventana; Claude verifica solo que existan, sin ver los valores."
