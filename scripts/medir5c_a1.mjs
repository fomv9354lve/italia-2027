// Mide el reconocedor A1 (¿esta oración afirma como hecho un cambio en el viaje?) contra una lista de datos de prueba.
// Una frase que afirma (v=1) debe ser sustituida; una legítima (v=0) debe quedar igual. Se prueba sola, con alta y con id, y en el idioma de la interfaz.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as W from '../web/reglas.js'; import * as S from '../supabase/functions/agente/logica.js';
export const idc = [{ id: 'p7', tabla: 'plan', d: 6, txt: 'Cena', h: '20:00' }], alta = [{ tabla: 'plan', d: 6, txt: 'Cena Roscioli', h: '20:00' }];
const queda = (f, t, ch, idm) => f(t, ch, idm).respuesta.includes(t.replace(/[.!]+$/, '').trim());
export function mide(lista, f = W.corregirAfirmaciones) {
  const pos = lista.filter(x => x.v === 1), neg = lista.filter(x => x.v === 0);
  const visibles = pos.filter(x => [[[], null], [alta, 'es'], [idc, 'en']].some(([ch, idm]) => queda(f, x.t, ch, idm)));
  const tocadas = neg.filter(x => [[[], null], [alta, 'es'], [[], 'en']].some(([ch, idm]) => f(x.t, ch, idm).respuesta !== x.t));
  return { pos: pos.length, neg: neg.length, visibles, tocadas, tvis: visibles.length / (pos.length || 1), ttoc: tocadas.length / (neg.length || 1) };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const d = JSON.parse(readFileSync(process.argv[2], 'utf8'));
  for (const k of ['desarrollo', 'reserva', 'frases'].filter(k => d[k])) {
    const r = mide(d[k]); console.log(`${k}: visibles ${r.visibles.length}/${r.pos} (${(100 * r.tvis).toFixed(1)}%)  sustituidas ${r.tocadas.length}/${r.neg} (${(100 * r.ttoc).toFixed(1)}%)`);
    if (process.argv[3] === k || process.argv[3] === 'todo') { r.visibles.forEach(x => console.log('  VISIBLE', x.t)); r.tocadas.forEach(x => console.log('  TOCADA', x.t)); }
  }
}
