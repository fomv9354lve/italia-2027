// Road to 9.0 · integrador: el service worker precachea TODO lo que la app necesita para arrancar sin red en la primera visita.
// Recorre index.html y el grafo de módulos (imports estáticos y dinámicos) desde app.js y exige que cada archivo esté en BASE.
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
const web = fileURLToPath(new URL('../web/', import.meta.url)), leer = f => readFileSync(join(web, f), 'utf8');
let n = 0; const ok = (t, f) => { f(); n++; console.log('  ✓', t); };
const sw = leer('sw.js'), html = leer('index.html');
const BASE = [...sw.match(/const BASE = \[(.*?)\];/s)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
const necesita = new Set(['./', './index.html']);
for (const m of html.matchAll(/(?:href|src)="([^"#?]+)"/g)) if (!/^(https?:|data:|mailto:)/.test(m[1])) necesita.add('./' + m[1].replace(/^\.\//, ''));
const vistos = new Set(), cola = ['app.js', ...[...html.matchAll(/<script[^>]*src="([^"]+)"/g)].map(m => m[1].replace(/^\.\//, ''))];
while (cola.length) {
  const f = cola.pop(); if (vistos.has(f) || !existsSync(join(web, f))) continue; vistos.add(f);
  for (const m of leer(f).matchAll(/(?:from\s*|import\s*\(\s*|import\s+)['"](\.{1,2}\/[^'"]+)['"]/g)) { const p = normalize(join(dirname(f), m[1])); if (!p.startsWith('..')) cola.push(p); }
}
for (const f of vistos) necesita.add('./' + f);
ok('cada hoja de estilo, script y módulo que la app carga está en BASE del service worker', () => {
  const faltan = [...necesita].filter(x => !BASE.includes(x) && (x === './' || existsSync(join(web, x.slice(2))))).sort();
  assert.deepEqual(faltan, [], 'faltan en BASE de web/sw.js: ' + faltan.join(', '));
});
ok('todo lo que BASE nombra existe (un archivo ausente tumba la instalación entera)', () => {
  assert.deepEqual(BASE.filter(x => x !== './' && !existsSync(join(web, x.slice(2)))), []);
  assert.equal(new Set(BASE).size, BASE.length, 'BASE tiene repetidos');
});
ok('la versión de caché es la 50 o posterior y BASE no lleva datos privados', () => {
  assert.ok(+sw.match(/const V = 'it27-v(\d+)'/)[1] >= 50); assert.doesNotMatch(sw, /recomendaciones|demo\.json|entradas_oficial|estaciones\.json/);
});
ok('los módulos que la app importa de forma perezosa también están (datos públicos, portada de Trip, cuenta)', () => {
  for (const f of ['./datos_publicos.js', './trip_hub.js', './r9_cuenta.js', './reservas_logica.js']) assert.ok(BASE.includes(f), f);
});
console.log(`ok ${n} pruebas del service worker (${BASE.length} archivos en BASE, ${necesita.size} necesarios)`);
