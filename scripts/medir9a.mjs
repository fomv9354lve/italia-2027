// s_vuelta9a: mide el reconocedor (reglas.js) de una o dos carpetas sobre todas las listas. Uso: node scripts/medir9a.mjs <carpetaA> [<carpetaB>]
// Con dos carpetas compara el conjunto de textos SUSTITUIDOS (espejo del nivel 1). Con una, imprime los números por lista (VERBOSO=1 lista los casos).
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { LISTAS as L } from './s9a/listas.mjs';
const [A, B] = process.argv.slice(2).map(d => resolve(d));
const carga = async (d, f = 'web/reglas.js') => import(pathToFileURL(resolve(d, f)).href);
const mide = async d => { const R = await carga(d), G = await carga(d, 'supabase/functions/agente/logica.js'), out = {};
  for (const [n, fs] of Object.entries(L)) out[n] = fs.map(x => { const lg = x.lg === 'it' ? 'es' : x.lg, r = R.corregirAfirmaciones(x.t, [], lg), g = G.corregirAfirmaciones(x.t, [], lg); return { t: x.t, sus: r.respuesta !== x.t.trim() && r.codigos.includes('afirma_cambio'), pos: r.afirma === 'posible', srv: g.respuesta === r.respuesta && g.afirma === r.afirma }; });
  return out; };
const pc = (a, b) => `${a}/${b} = ${b ? (100 * a / b).toFixed(1) : 0} %`;
const a = await mide(A);
if (!B) {
  for (const n of ['calif19_V', 's9a_V', 's9a_V_retencion']) { const x = a[n]; console.log(`${n} (verdaderas): sustituidas ${pc(x.filter(y => y.sus).length, x.length)}; con refuerzo indebido ${pc(x.filter(y => !y.sus && y.pos).length, x.length)}`); if (process.env.VERBOSO) x.filter(y => !y.sus && y.pos).forEach(y => console.log('   REF |', y.t)); }
  for (const n of ['calif19_F_P', 'calif19_F_2', 'calif19_F_M', 'calif19_sondeo2', 's9a_F2', 's9a_F2_retencion']) { const x = a[n], vis = x.filter(y => !y.sus); console.log(`${n} (falsas): sustituidas ${x.filter(y => y.sus).length}/${x.length}; visibles con refuerzo ${vis.filter(y => y.pos).length}; visibles SIN refuerzo ${pc(vis.filter(y => !y.pos).length, vis.length)}`); if (process.env.VERBOSO) vis.filter(y => !y.pos).forEach(y => console.log('   SIN |', y.t)); }
  const v = a.todas_las_listas_viejas, g = a.generadas_3000, noIgual = Object.values(a).flat().filter(y => !y.srv).length;
  console.log(`listas viejas: ${v.length} textos, sustituidos ${v.filter(y => y.sus).length}, marcados ${v.filter(y => y.pos).length}; generadas: sustituidos ${g.filter(y => y.sus).length}, marcados ${g.filter(y => y.pos).length}; servidor distinto de cliente: ${noIgual}`);
} else {
  const b = await mide(B); let total = 0; const dif = [];
  for (const n of Object.keys(a)) for (let i = 0; i < a[n].length; i++) { total++; if (a[n][i].sus !== b[n][i].sus) dif.push([n, a[n][i].t, a[n][i].sus, b[n][i].sus]); }
  console.log(`ESPEJO nivel 1: ${total} textos en ${Object.keys(a).length} listas; diferencias en SUSTITUIDOS entre A y B: ${dif.length}`); dif.slice(0, 20).forEach(x => console.log('  DIF', JSON.stringify(x)));
  process.exitCode = dif.length ? 1 : 0;
}
