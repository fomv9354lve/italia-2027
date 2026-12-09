#!/bin/bash
# Lighthouse en móvil sobre la demo: accesibilidad y buenas prácticas. Requiere el servidor en 8728 y Chrome instalado.
# Uso: bash scripts/lighthouse.sh   (URL=... para otra dirección). Deja el JSON en $OUT (por omisión /tmp/insieme-lh.json).
URL="${URL:-http://localhost:8728/web/?demo}"; OUT="${OUT:-/tmp/insieme-lh.json}"
export CHROME_PATH="${CHROME_PATH:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
npx --yes lighthouse "$URL" --form-factor=mobile --only-categories=accessibility,best-practices \
  --chrome-flags="--headless=new --no-sandbox" --output=json --output-path="$OUT" --quiet || exit 1
node -e '
const r=require(process.argv[1]);
for(const [k,v] of Object.entries(r.categories)) console.log(k, Math.round(v.score*100));
for(const a of Object.values(r.audits)) if(a.score!==null && a.score<1 && a.scoreDisplayMode!=="informative" && a.scoreDisplayMode!=="notApplicable")
  console.log("-", a.id, a.score, "|", a.title, "|", (a.details?.items||[]).slice(0,4).map(i=>i.node?.snippet||i.url||i.description||"").join(" ; ").slice(0,300));
' "$OUT"
