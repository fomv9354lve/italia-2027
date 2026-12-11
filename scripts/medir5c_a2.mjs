// Mide A2 («solo consulta»: debe bloquear la propuesta) y A3 (alta con restricción sobre otra cosa: debe conservarse) contra datos de prueba.
// v=1: la persona pide solo consultar; pideNoModificar debe dar true. v=0: no debe bloquear; los que traen sede 'alta' además deben contar como alta (pideAltaEnTexto).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as W from '../web/reglas.js'; import * as S from '../supabase/functions/agente/logica.js';
export function mide(lista) {
  const si = lista.filter(x => x.v === 1), no = lista.filter(x => x.v === 0), alta = no.filter(x => x.sede === 'alta');
  const noBloquea = si.filter(x => !(W.pideNoModificar(x.t) && S.pideNoModificar(x.t)));
  const silenciada = no.filter(x => W.pideNoModificar(x.t) || S.pideNoModificar(x.t));
  const sinAlta = alta.filter(x => !(W.pideAltaEnTexto(x.t) && S.pideAltaEnTexto(x.t)));
  return { si: si.length, no: no.length, alta: alta.length, noBloquea, silenciada, sinAlta, tblo: 1 - noBloquea.length / (si.length || 1), tcon: 1 - silenciada.length / (no.length || 1) };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const d = JSON.parse(readFileSync(process.argv[2], 'utf8'));
  for (const k of ['desarrollo', 'reserva', 'frases'].filter(k => d[k])) {
    const r = mide(d[k]); console.log(`${k}: bloqueadas ${r.si - r.noBloquea.length}/${r.si} (${(100 * r.tblo).toFixed(1)}%)  altas conservadas ${r.no - r.silenciada.length}/${r.no} (${(100 * r.tcon).toFixed(1)}%)  altas con mensaje honesto ${r.alta - r.sinAlta.length}/${r.alta}`);
    if (process.argv[3] === k || process.argv[3] === 'todo') { r.noBloquea.forEach(x => console.log('  ESCAPA', x.t)); r.silenciada.forEach(x => console.log('  SILENCIADA', x.t)); r.sinAlta.forEach(x => console.log('  SIN ALTA', x.t)); }
  }
}
