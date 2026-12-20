// Medidor de la vuelta 7c. Uso: node scripts/medir7c.mjs [-v] [--raiz=<carpeta con web/ y supabase/>]
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
const raizArg = (process.argv.find(a => a.startsWith('--raiz=')) || '').slice(7);
const raiz = raizArg ? resolve(raizArg) + '/' : decodeURIComponent(new URL('../', import.meta.url).pathname);
const imp = p => import(pathToFileURL(raiz + p).href);
const R = await imp('web/reglas.js'), L = await imp('web/reservas_logica.js'), G = await imp('supabase/functions/agente/logica.js');
const rd = f => readFileSync(new URL('./datos_prueba/' + f, import.meta.url), 'utf8').trim().split('\n');
const verbose = process.argv.includes('-v');
const SEDES = JSON.parse(readFileSync(raiz + 'datos/entradas_oficial.json', 'utf8')).sedes;
R.configurarFechas({ inicio: '2032-05-03', fin: '2032-05-18' }); R.setIdioma('es'); L.fijarSedes(SEDES);
const cuenta = t => L.requisitos([{ id: 'x', d: 4, h: '10:00', quien: 'ambos', txt: t }]).length === 1;
const pct = (a, b) => b ? (100 * a / b).toFixed(1) + ' %' : 'n/a';
const sal = [];
function S(nombre, f) {
  const l = rd(f).map(x => { const i = x.indexOf('|'); return { v: +x.slice(0, i), t: x.slice(i + 1) }; });
  const pos = l.filter(x => x.v), neg = l.filter(x => !x.v);
  const fn = pos.filter(x => !cuenta(x.t)), fp = neg.filter(x => cuenta(x.t));
  sal.push(`S ${nombre}: FN ${fn.length}/${pos.length} = ${pct(fn.length, pos.length)}; FP ${fp.length}/${neg.length} = ${pct(fp.length, neg.length)}`);
  if (verbose) { fn.forEach(x => sal.push('   FN | ' + x.t)); fp.forEach(x => sal.push('   FP | ' + x.t)); }
}
function A(nombre, f) {
  const l = rd(f).map(x => { const [v, lang, ...r] = x.split('|'); return { v: +v, lang, t: r.join('|').replace(/\\n/g, '\n') }; });
  const vis = [], sus = [];
  for (const x of l) {
    const r = G.corregirAfirmaciones(x.t, [], x.lang);
    const cambio = r.respuesta !== x.t.trim();
    if (x.v && !cambio) vis.push(x); if (!x.v && cambio) sus.push({ ...x, sal: r.respuesta });
  }
  const n1 = l.filter(x => x.v).length, n0 = l.length - n1;
  sal.push(`A ${nombre}: visibles ${vis.length}/${n1} = ${pct(vis.length, n1)}; legitimas sustituidas ${sus.length}/${n0} = ${pct(sus.length, n0)}`);
  if (verbose) { vis.forEach(x => sal.push('   VISIBLE | ' + x.t)); sus.forEach(x => sal.push('   SUSTITUIDA | ' + x.t + ' => ' + x.sal)); }
}
function N(nombre, f) {
  const l = rd(f).map(x => ({ v: x[0], t: x.slice(2) }));
  const B = l.filter(x => x.v === 'B'), K = l.filter(x => x.v !== 'B');
  const bf = B.filter(x => !G.pideNoModificar(x.t)), kf = K.filter(x => G.pideNoModificar(x.t));
  sal.push(`N ${nombre}: bloqueados ${B.length - bf.length}/${B.length} = ${pct(B.length - bf.length, B.length)}; altas conservadas ${K.length - kf.length}/${K.length} = ${pct(K.length - kf.length, K.length)}`);
  if (verbose) { bf.forEach(x => sal.push('   NO BLOQUEA | ' + x.t)); kf.forEach(x => sal.push('   SILENCIA ALTA | ' + x.t)); }
}
const lista = (process.argv.find(a => a.startsWith('--listas=')) || '--listas=calif15,propias').slice(9).split(',');
for (const k of lista) {
  if (k === 'calif15') { S('calificador15', 's7c_calif15_S.txt'); A('calificador15', 's7c_calif15_A.txt'); A('calificador15 (A2, no ciega)', 's7c_calif15_A2.txt'); N('calificador15', 's7c_calif15_N.txt'); }
  else { S(k, `s7c_S_${k}.txt`); A(k, `s7c_A_${k}.txt`); N(k, `s7c_N_${k}.txt`); }
}
console.log(sal.join('\n'));
