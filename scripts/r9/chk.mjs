// Marcador de comprobaciones de la suite «Road to 9.0». Cada comprobación lleva el ID del plan (T01 a T36).
// Salida: una línea legible y una línea de máquina «R9 <ESTADO> <ID> | <nombre> | <detalle>» que lee scripts/r9/correr.sh.
let bien = 0, fallas = 0, noCorridas = 0, bloqueadas = 0;
const lin = (est, id, nombre, extra = '') => console.log(`R9 ${est} ${id} | ${nombre} | ${String(extra).replace(/\s+/g, ' ').slice(0, 420)}`);
export function chk(id, nombre, cond, extra = '') {
  if (cond) { bien++; console.log('  ✓', id, nombre); lin('PASS', id, nombre); } else { fallas++; console.log('  ✗', id, nombre, '|', String(extra).slice(0, 300)); lin('FAIL', id, nombre, extra); }
}
export const noCorrida = (id, nombre, motivo) => { noCorridas++; console.log('  -', id, nombre, '| NOT_RUN:', motivo); lin('NOT_RUN', id, nombre, motivo); };
export const bloqueada = (id, nombre, motivo) => { bloqueadas++; console.log('  -', id, nombre, '| BLOCKED:', motivo); lin('BLOCKED', id, nombre, motivo); };
// Ejecuta una comprobación que puede lanzar: una excepción cuenta como falla con su mensaje.
export function seguro(id, nombre, f) { try { const r = f(); chk(id, nombre, r === true || r?.ok === true, r?.extra ?? ''); } catch (e) { chk(id, nombre, false, 'excepción: ' + String(e?.message || e).slice(0, 250)); } }
export function fin() { console.log(`\n${bien} bien, ${fallas} fallas, ${noCorridas + bloqueadas} no corridas`); if (fallas) process.exitCode = 1; } // ARQ-01: una falla sale con código 1
