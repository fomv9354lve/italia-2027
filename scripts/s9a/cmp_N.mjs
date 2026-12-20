import { readFileSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const [A, B] = process.argv.slice(2).map(d => resolve(d));
const RA = await import(pathToFileURL(resolve(A, 'web/reglas.js')).href), RB = await import(pathToFileURL(resolve(B, 'web/reglas.js')).href);
const dir = decodeURIComponent(new URL('../datos_prueba/', import.meta.url).pathname);
const L = [];
for (const f of readdirSync(dir)) if (/_N_|_N\.|calif.*_N/.test(f)) for (const l of readFileSync(dir + f, 'utf8').split('\n')) if (l.trim()) L.push([f, l.split('|').pop()]);
for (const l of readFileSync(new URL('./lista_N.txt', import.meta.url), 'utf8').trim().split('\n')) L.push(['calif19_N', l.split('|').pop()]);
let dif = 0; for (const [f, t] of L) { const a = RA.pideNoModificar(t), b = RB.pideNoModificar(t), x = RA.pideAltaEnTexto(t), y = RB.pideAltaEnTexto(t); if (a !== b || x !== y) { dif++; console.log(`DIF ${f}: copia=${a} base=${b} | ${t}`); } }
console.log(`N: ${L.length} textos, diferencias ${dif}`);
