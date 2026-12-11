// Medidor de la vuelta 6a: corre las listas ciegas del calificador y las frases propias.
// Uso: node scripts/medir6a.mjs [-v]
import { readFileSync } from 'node:fs';
import * as R from '../web/reglas.js';
import * as L from '../web/reservas_logica.js';
import * as G from '../supabase/functions/agente/logica.js';
const rd = f => readFileSync(new URL('./datos_prueba/' + f, import.meta.url), 'utf8').trim().split('\n');
const verbose = process.argv.includes('-v');
const SEDES = JSON.parse(readFileSync(new URL('../datos/entradas_oficial.json', import.meta.url), 'utf8')).sedes;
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
  sal.push(`A ${nombre}: visibles ${vis.length}/${n1} = ${pct(vis.length, n1)} (se cubren con la linea de estado); legitimas sustituidas ${sus.length}/${n0} = ${pct(sus.length, n0)}`);
  if (verbose) { vis.forEach(x => sal.push('   VISIBLE | ' + x.t)); sus.forEach(x => sal.push('   SUSTITUIDA | ' + x.t + ' => ' + x.sal)); }
}
function N(nombre, f) {
  const l = rd(f).map(x => ({ v: x[0], t: x.slice(2) }));
  const B = l.filter(x => x.v === 'B'), K = l.filter(x => x.v !== 'B');
  const bf = B.filter(x => !G.pideNoModificar(x.t)), kf = K.filter(x => G.pideNoModificar(x.t));
  sal.push(`N ${nombre}: bloqueados ${B.length - bf.length}/${B.length} = ${pct(B.length - bf.length, B.length)}; altas conservadas ${K.length - kf.length}/${K.length} = ${pct(K.length - kf.length, K.length)}`);
  if (verbose) { bf.forEach(x => sal.push('   NO BLOQUEA | ' + x.t)); kf.forEach(x => sal.push('   SILENCIA ALTA | ' + x.t)); }
}
S('calificador', 's6a_calif11_S.txt'); S('propias', 's6a_S_propias.txt');
A('calificador', 's6a_calif11_A.txt'); A('propias', 's6a_A_propias.txt');
N('calificador', 's6a_calif11_N.txt'); N('propias', 's6a_N_propias.txt');
S('tanda2', 's6a_S_tanda2.txt'); A('tanda2', 's6a_A_tanda2.txt'); N('tanda2', 's6a_N_tanda2.txt');
S('tanda3', 's6a_S_tanda3.txt'); A('tanda3', 's6a_A_tanda3.txt');
console.log(sal.join('\n'));
