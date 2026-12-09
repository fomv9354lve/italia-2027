// Verificador INDEPENDIENTE de itinerarios (no importa nada del solver ni de tiempos.js). Constructor ≠ verificador.
// Revisa un resultado de resolverDia contra la instancia original: ventanas duras, duraciones, sin teletransporte (tiempo de camino
// entre paradas), vetos, duplicados, regreso antes de tFin, y recalcula premio, camino y objetivo desde cero.
// verificar(inst, paradas) → { ok, errores:[texto], premio, caminado, objetivo }
const EPS = 1e-6;

function capa0(a, b, ciudad) { // misma convención documentada (×1.3 a 4.5 km/h), con otra forma de la fórmula (haversine con atan2)
  const r = Math.PI / 180, R = 6371008.8;
  const s1 = Math.sin((b.lat - a.lat) * r / 2), s2 = Math.sin((b.lng - a.lng) * r / 2);
  const h = s1 * s1 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * s2 * s2;
  const m = 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return m * 1.3 / 1000 / 4.5 * 60;
}

export function verificar(inst, paradas, opts = {}) {
  const errores = [], tiempo = inst.tiempo || ((a, b) => capa0(a, b, inst.ciudad));
  const tol = opts.tolerancia ?? EPS, por = new Map((inst.candidatos || []).map(c => [c.id, c]));
  const vetos = new Set(inst.vetos || []), vistos = new Set();
  const lam = inst.lambda ?? 0.004, phi = inst.phi ?? 0.01, cap = inst.capCaminado ?? 150;
  const fin = inst.fin || inst.inicio;
  let pos = inst.inicio, libre = inst.t0, w = 0, premio = 0;
  for (const p of paradas) {
    const c = por.get(p.id);
    if (!c) { errores.push(`parada desconocida: ${p.id}`); continue; }
    if (vetos.has(p.id)) errores.push(`veto violado: ${p.id}`);
    if (vistos.has(p.id)) errores.push(`parada repetida: ${p.id}`);
    vistos.add(p.id);
    const d = tiempo(pos, c);
    w += d;
    if (p.inicio < libre + d - tol) errores.push(`${p.id}: empieza a ${p.inicio.toFixed(2)} pero no puede llegar antes de ${(libre + d).toFixed(2)}`);
    if (Math.abs(p.fin - p.inicio - c.dur) > tol) errores.push(`${p.id}: duración ${(p.fin - p.inicio).toFixed(2)} ≠ ${c.dur}`);
    const ventanas = c.ventanas || [[0, 1440]];
    if (!ventanas.some(([a, b]) => p.inicio >= a - tol && p.fin <= b + tol)) errores.push(`${p.id}: fuera de ventana (${p.inicio.toFixed(1)}–${p.fin.toFixed(1)})`);
    premio += c.premio; libre = p.fin; pos = c;
  }
  const vuelta = libre + tiempo(pos, fin);
  w += tiempo(pos, fin);
  if (vuelta > inst.tFin + tol) errores.push(`regreso a ${vuelta.toFixed(2)} pasa de ${inst.tFin}`);
  const objetivo = premio - lam * w - (w > cap ? phi * (w - cap) : 0);
  return { ok: errores.length === 0, errores, premio, caminado: w, objetivo, regreso: vuelta };
}

/** Mejor objetivo de una ruta de ids puesta en el orden dado, arrancando cada parada lo más temprano posible (para fuerza bruta). */
export function objetivoDeOrden(inst, ids) {
  const tiempo = inst.tiempo || ((a, b) => capa0(a, b, inst.ciudad));
  const por = new Map(inst.candidatos.map(c => [c.id, c]));
  const paradas = []; let pos = inst.inicio, t = inst.t0;
  for (const id of ids) {
    const c = por.get(id); t += tiempo(pos, c);
    let s = -1;
    for (const [a, b] of [...(c.ventanas || [[0, 1440]])].sort((x, y) => x[0] - y[0])) { const x = Math.max(t, a); if (x + c.dur <= b + EPS) { s = x; break; } }
    if (s < 0) return null;
    paradas.push({ id, inicio: s, fin: s + c.dur }); t = s + c.dur; pos = c;
  }
  const r = verificar(inst, paradas);
  return r.ok ? r.objetivo : null;
}
