// Reloj controlado para pruebas de plazos: sustituye setTimeout/clearTimeout de globalThis y solo dispara un temporizador cuando la prueba
// llama a avanzar(ms). Determinista: no depende de la carga de la máquina. Úsalo en pruebas que corren SOLAS (pruebaPesada en prueba_cierre_codex.mjs).
export function relojControlado() {
  const real = { setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout };
  let ahora = 0, sec = 0; const pendientes = new Map();
  globalThis.setTimeout = (f, ms = 0, ...a) => { const id = ++sec; pendientes.set(id, { cuando: ahora + Math.max(0, +ms || 0), f, a }); return id; };
  globalThis.clearTimeout = id => { pendientes.delete(id); };
  return {
    programados: () => [...pendientes.values()].map(p => p.cuando - ahora),
    avanzar(ms) {
      ahora += ms;
      for (const [id, p] of [...pendientes].sort((x, y) => x[1].cuando - y[1].cuando)) if (p.cuando <= ahora && pendientes.has(id)) { pendientes.delete(id); p.f(...p.a); }
    },
    restaurar() { Object.assign(globalThis, real); },
  };
}
// Deja correr las promesas ya resueltas (sin depender de temporizadores).
export const vaciarMicrotareas = async (vueltas = 20) => { for (let i = 0; i < vueltas; i++) await new Promise(r => setImmediate(r)); };
// Observa una promesa sin esperarla: estado() → 'pendiente' | 'resuelta' | 'rechazada'.
export function observar(p) { const o = { e: 'pendiente', error: null }; p.then(() => { o.e = 'resuelta'; }, e => { o.e = 'rechazada'; o.error = e; }); return { estado: () => o.e, error: () => o.error }; }
