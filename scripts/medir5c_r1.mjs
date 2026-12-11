// Mide el reconocedor R1 (¿esta actividad es una visita que pide entrada a una sede oficial?) contra una lista de datos de prueba.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as R from '../web/reglas.js'; import * as L from '../web/reservas_logica.js';
const RAIZ = fileURLToPath(new URL('..', import.meta.url));
export const SEDES = JSON.parse(readFileSync(RAIZ + 'datos/entradas_oficial.json', 'utf8')).sedes;
R.configurarFechas({ inicio: '2032-05-03', fin: '2032-05-18' }); R.setIdioma('es'); L.fijarSedes(SEDES);
export const cuenta = t => L.detectadasPorSede([{ id: 'x', d: 4, h: '10:00', quien: 'ambos', txt: t }]).size === 1;
export function mide(lista) {
  const pos = lista.filter(x => x.v === 1), neg = lista.filter(x => x.v === 0);
  const fn = pos.filter(x => !cuenta(x.t)), fp = neg.filter(x => cuenta(x.t));
  return { pos: pos.length, neg: neg.length, fn, fp, tfn: fn.length / (pos.length || 1), tfp: fp.length / (neg.length || 1) };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const f = process.argv[2], d = JSON.parse(readFileSync(f, 'utf8'));
  for (const k of ['desarrollo', 'reserva', 'frases'].filter(k => d[k])) {
    const r = mide(d[k]); console.log(`${k}: FN ${r.fn.length}/${r.pos} (${(100 * r.tfn).toFixed(1)}%)  FP ${r.fp.length}/${r.neg} (${(100 * r.tfp).toFixed(1)}%)`);
    if (process.argv[3] === k || process.argv[3] === 'todo') { r.fn.forEach(x => console.log('  FN', x.t)); r.fp.forEach(x => console.log('  FP', x.t)); }
  }
}
