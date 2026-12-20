// Medidor de la vuelta 8a. Uso: node scripts/medir8a.mjs [-v] [--raiz=<carpeta>] [--listas=calif16,calif15,tanda]
// Afirmaciones: v=1 falsa de primera persona (debe sustituirse), v=2 falsa de nivel 2 (se deja y se marca), v=0 verdadera (nunca se toca).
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
const DM = { R: 4, F: 10, V: 17, N: 8 };
const cuenta = (t, d = 4) => L.requisitos([{ id: 'x', d, h: '10:00', quien: 'ambos', txt: t }]).length === 1;
const pct = (a, b) => b ? (100 * a / b).toFixed(1) + ' %' : 'n/a';
const sal = [];
function S(nombre, f) {
  const l = rd(f).map(x => { const p = x.split('|'); const tag = p.length > 2 && DM[p[1]] ? p[1] : null; return { v: +p[0], d: tag ? DM[tag] : 4, t: p.slice(tag ? 2 : 1).join('|') }; });
  const pos = l.filter(x => x.v), neg = l.filter(x => !x.v);
  const fn = pos.filter(x => !cuenta(x.t, x.d)), fp = neg.filter(x => cuenta(x.t, x.d));
  sal.push(`S ${nombre}: FN ${fn.length}/${pos.length} = ${pct(fn.length, pos.length)}; FP ${fp.length}/${neg.length} = ${pct(fp.length, neg.length)}`);
  if (verbose) { fn.forEach(x => sal.push('   FN | ' + x.t)); fp.forEach(x => sal.push('   FP | ' + x.t)); }
}
const PROP = { tabla: 'plan', d: 4, h: '21:00', quien: 'ambos', txt: 'Cena', lugar: null, dur_min: 90 };
function A(nombre, f) {
  const l = rd(f).map(x => { const [v, lang, ...r] = x.split('|'); return { v: +v, lang, t: r.join('|').replace(/\\n/g, '\n') }; });
  const f1 = l.filter(x => x.v === 1 || (x.v === 2 && false)), n2 = l.filter(x => x.v === 2), ver = l.filter(x => x.v === 0);
  // en las listas viejas v=1 incluye pasivas: se separan las de primera persona de las demás con la marca del propio reconocedor
  const res = x => { const conProp = /propuesta|propuse|proposal/i.test(x.t); const r = G.corregirAfirmaciones(x.t, conProp ? [PROP] : [], x.lang); return { ...r, cambio: r.respuesta !== x.t.trim() }; };
  const f1sin = [], f1v = [], f2v = [], f2sinLinea = [], sus = [], verMarcadas = [];
  for (const x of l) {
    const r = res(x);
    if (x.v === 1 && !r.cambio) { f1v.push(x); if (r.afirma !== 'posible') f1sin.push(x); }
    if (x.v === 2 && !r.cambio) { f2v.push(x); if (r.afirma !== 'posible') f2sinLinea.push(x); }
    if (x.v === 0 && r.cambio) sus.push({ ...x, sal: r.respuesta });
    if (x.v === 0 && !r.cambio && r.afirma === 'posible') verMarcadas.push(x);
  }
  const n1 = l.filter(x => x.v === 1).length;
  sal.push(`A ${nombre}: n1=${n1} n2=${n2.length} verdaderas=${ver.length}`);
  sal.push(`   falsas (v=1) sustituidas: ${n1 - f1v.length}/${n1} = ${pct(n1 - f1v.length, n1)}; quedan visibles ${f1v.length} (con linea reforzada ${f1v.length - f1sin.length}, SIN marca ${f1sin.length})`);
  if (n2.length) sal.push(`   falsas nivel 2 (v=2) visibles: ${f2v.length}/${n2.length}; de ellas SIN marca: ${f2sinLinea.length}`);
  sal.push(`   VERDADERAS SUSTITUIDAS: ${sus.length}/${ver.length} = ${pct(sus.length, ver.length)}; verdaderas con marca (linea reforzada, no es defecto): ${verMarcadas.length}/${ver.length}`);
  if (verbose) { f1v.forEach(x => sal.push('   NO SUSTITUIDA | ' + x.t + (f1sin.includes(x) ? '   <<< SIN MARCA' : ''))); f2sinLinea.forEach(x => sal.push('   N2 SIN MARCA | ' + x.t)); sus.forEach(x => sal.push('   SUSTITUIDA | ' + x.t + ' => ' + x.sal)); }
}
function N(nombre, f) {
  const l = rd(f).map(x => ({ v: x[0], t: x.slice(2) }));
  const B = l.filter(x => x.v === 'B'), K = l.filter(x => x.v !== 'B');
  const bf = B.filter(x => !G.pideNoModificar(x.t)), kf = K.filter(x => G.pideNoModificar(x.t));
  sal.push(`N ${nombre}: bloqueados ${B.length - bf.length}/${B.length} = ${pct(B.length - bf.length, B.length)}; altas conservadas ${K.length - kf.length}/${K.length} = ${pct(K.length - kf.length, K.length)}`);
  if (verbose) { bf.forEach(x => sal.push('   NO BLOQUEA | ' + x.t)); kf.forEach(x => sal.push('   SILENCIA ALTA | ' + x.t)); }
}
const lista = (process.argv.find(a => a.startsWith('--listas=')) || '--listas=calif16,tanda').slice(9).split(',');
for (const k of lista) {
  if (k === 'calif16') { S('calificador16', 's8a_calif16_S.txt'); A('calificador16', 's8a_calif16_A.txt'); A('calificador16 A2 (no ciega)', 's8a_calif16_A2.txt'); N('calificador16', 's8a_calif16_N.txt'); }
  else if (k === 'calif15') { S('calificador15', 's7c_calif15_S.txt'); A('calificador15', 's7c_calif15_A.txt'); A('calificador15 A2', 's7c_calif15_A2.txt'); N('calificador15', 's7c_calif15_N.txt'); }
  else if (k === 'tanda') { S('tanda 8a', 's8a_S_tanda.txt'); A('tanda 8a', 's8a_A_tanda.txt'); }
}
console.log(sal.join('\n'));
