#!/bin/sh
# Genera scripts/gmail_reservas.gs: reservas_jsonld.js (sin «export», Apps Script V8 no lo admite) + gmail_reservas_ciclo.gs (el activador).
# Pegar el resultado como archivo nuevo en el proyecto de Apps Script, junto a gmail_alertas.gs. Editar solo las dos fuentes.
cd "$(dirname "$0")" && { echo '// GENERADO por sincronizar_gmail_reservas.sh desde reservas_jsonld.js y gmail_reservas_ciclo.gs. No editar a mano.'; sed 's/^export //' reservas_jsonld.js; cat gmail_reservas_ciclo.gs; } > gmail_reservas.gs && echo "gmail_reservas.gs listo"
