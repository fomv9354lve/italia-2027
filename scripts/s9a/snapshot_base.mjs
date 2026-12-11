// Genera datos_prueba/s9a_sustituidas_base.txt: los textos que la BASE sustituye (nivel 1). Uso: node scripts/s9a/snapshot_base.mjs <carpetaBase>
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { writeFileSync } from 'node:fs';
import { LISTAS } from './listas.mjs';
const R = await import(pathToFileURL(resolve(process.argv[2], 'web/reglas.js')).href);
const sus = new Set(); let total = 0;
for (const fs of Object.values(LISTAS)) for (const x of fs) { total++; const r = R.corregirAfirmaciones(x.t, [], x.lg === 'it' ? 'es' : x.lg); if (r.respuesta !== x.t.trim() && r.codigos.includes('afirma_cambio')) sus.add(x.t); }
writeFileSync(new URL('../datos_prueba/s9a_sustituidas_base.txt', import.meta.url), `# ${total} textos medidos; ${sus.size} textos distintos sustituidos por la base (nivel 1)\n` + [...sus].sort().join('\n') + '\n');
console.log(total, sus.size);
