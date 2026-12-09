// Pruebas del motor de rutas (web/motor/*). Uso: node scripts/prueba_motor.mjs → termina en «ok N pruebas»
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import * as prof from '../web/motor/profundidad.js';
import * as tiempos from '../web/motor/tiempos.js';
import { resolverDia } from '../web/motor/solver.js';
import { verificar, objetivoDeOrden } from '../web/motor/verificador.js';
import * as cal from '../web/motor/calibrar.js';

const HS = JSON.parse(readFileSync(new URL('../datos/hotspots.json', import.meta.url), 'utf8')).ciudades;
let n = 0;
const prueba = async (nombre, f) => { try { await f(); n++; } catch (e) { console.error('FALLA:', nombre, '\n', e.stack); process.exit(1); } };
const mulberry = s => () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// ---------- hotspots ----------
await prueba('hotspots: 7 ciudades, coordenadas en Italia y D_m', () => {
  for (const c of ['Roma', 'Nápoles', 'Pompeya', 'Florencia', 'Siena', 'San Gimignano', 'Venecia']) {
    assert.ok(HS[c].hotspots.length >= 3, c); assert.ok(HS[c].D_m > 0);
    for (const h of HS[c].hotspots) { assert.ok(h.lat > 36 && h.lat < 47 && h.lng > 6 && h.lng < 19, h.nombre); assert.ok(h.es && h.fuente); }
  }
  assert.equal(HS['Venecia'].D_m, 400);
  const col = HS['Roma'].hotspots.find(h => h.nombre === 'Colosseum');
  assert.ok(prof.distM(col, { lat: 41.8902, lng: 12.4922 }) < 300);
});

// ---------- profundidad ----------
const ctxRoma = { hotspots: HS['Roma'].hotspots, D_m: 700, ns: [40, 80, 150, 300, 600, 1200, 3000, 8000, 20000] };
const base = { lat: 41.9, lng: 12.5, rating: 4.5, n: 300, es_comida: true, precio_nivel: 2, reviews: [{ languageCode: 'it' }, { languageCode: 'en' }, { languageCode: 'it' }, { languageCode: 'es' }, { languageCode: 'it' }] };
await prueba('monotonía: más reseñas → menos nicho', () => {
  let ant = 2;
  for (const k of [30, 60, 200, 700, 2500, 9000, 30000]) { const v = prof.nicho(k, ctxRoma.ns).valor; assert.ok(v <= ant + 1e-12, `n=${k}`); ant = v; }
  assert.ok(prof.nicho(30, ctxRoma.ns).valor > prof.nicho(30000, ctxRoma.ns).valor);
  assert.equal(prof.nicho(10, ctxRoma.ns).valor, 0.5);
});
await prueba('monotonía: más lejos → más alejamiento (y tope 1)', () => {
  const col = HS['Roma'].hotspots[0]; let ant = -1;
  for (const dlat of [0, 0.001, 0.003, 0.006, 0.02, 0.5]) { const a = prof.alejamiento({ lat: col.lat + dlat, lng: col.lng }, [col], 700).valor; assert.ok(a >= ant); assert.ok(a <= 1); ant = a; }
});
await prueba('monotonía: rating, italiano y editorial suben prof; prof en [0,1]', () => {
  const p = l => prof.profundidad(l, ctxRoma).prof;
  assert.ok(p({ ...base, rating: 4.6 }) >= p({ ...base, rating: 4.1 }) && p({ ...base, rating: 4.1 }) > p({ ...base, rating: 3.7 }));
  assert.equal(p({ ...base, rating: 3.7 }), 0);
  const it = k => ({ ...base, reviews: Array.from({ length: 5 }, (_, i) => ({ languageCode: i < k ? 'it' : 'en' })) });
  for (let k = 0; k < 5; k++) assert.ok(p(it(k + 1)) >= p(it(k)));
  assert.ok(p({ ...base, editorial: [{ lista: "Osterie d'Italia", anio: 2026, url: 'https://x' }] }) > p(base));
  for (const l of [base, { ...base, rating: 5, n: 31 }, {}]) { const v = p(l); assert.ok(v >= 0 && v <= 1); }
});
await prueba('Sin confirmar si faltan rating, n o reseñas; el chip no inventa', () => {
  const l = { lat: 41.95, lng: 12.45, es_comida: true };
  const r = prof.profundidad(l, ctxRoma); assert.deepEqual(r.sinConfirmar, ['rating', 'userRatingCount', 'reseñas']);
  const c = prof.chip(l, r); assert.ok(c.sinConfirmar && c.texto.includes('Sin confirmar'));
  assert.ok(!/reseñas originales|solo \d+/.test(c.texto));
});
await prueba('chip: 2 componentes mayores, con frases de datos de la entrada', () => {
  const l = { ...base, lat: 41.935, lng: 12.45, rating: 4.7, n: 180, editorial: [{ lista: "Osterie d'Italia", anio: 2026, url: 'https://slowfood.it/x' }], price_range: { min: 15, max: 25 } };
  const r = prof.profundidad(l, ctxRoma), c = prof.chip(l, r);
  assert.equal(c.razones.length, 2);
  const top = Object.entries(r.aporte).sort((a, b) => b[1] - a[1]).slice(0, 2).map(x => x[0]);
  assert.deepEqual(c.razones.map(x => x.clave).sort(), top.sort());
  const fr = Object.fromEntries(c.razones.map(x => [x.clave, x.frase]));
  if (fr.nicho) assert.equal(fr.nicho, 'solo 180 reseñas y 4.7 de nota');
  if (fr.editorial) assert.equal(fr.editorial, "Osterie d'Italia 2026");
  if (fr.precio) assert.equal(fr.precio, 'cuenta de 15 a 25 €');
  // sin n no hay frase de nicho aunque el componente pese: el chip pasa al siguiente con evidencia
  const sinN = { ...l, n: undefined }, c2 = prof.chip(sinN, prof.profundidad(sinN, ctxRoma));
  assert.ok(!c2.razones.some(x => x.clave === 'nicho')); assert.ok(c2.sinConfirmar);
  assert.equal(c.razones.find(x => x.clave === 'editorial')?.enlace ?? 'https://slowfood.it/x', 'https://slowfood.it/x');
});
await prueba('puntaje: m=0 favorece íconos, m=1 joyas; trampa excluida en local; premioPersona', () => {
  const col = HS['Roma'].hotspots[0];
  const icono = { lat: col.lat + 0.0005, lng: col.lng, rating: 4.4, n: 50000, types: ['tourist_attraction'], reviews: [{ languageCode: 'en' }, { languageCode: 'en' }] };
  const joya = { lat: 41.8775, lng: 12.4775, rating: 4.7, n: 120, reviews: Array(5).fill({ languageCode: 'it' }), editorial: [{ lista: 'Gambero Rosso', url: 'u' }] };
  const ri = prof.profundidad(icono, ctxRoma), rj = prof.profundidad(joya, ctxRoma);
  assert.ok(prof.puntaje(icono, ri, 0, ctxRoma).S > prof.puntaje(joya, rj, 0, ctxRoma).S);
  assert.ok(prof.puntaje(joya, rj, 1, ctxRoma).S > prof.puntaje(icono, ri, 1, ctxRoma).S);
  assert.ok(ri.trampa); assert.equal(prof.puntaje(icono, ri, 1, ctxRoma).excluido, true);
  const sinTrampa = prof.puntaje(icono, { ...ri, trampa: false }, 0, ctxRoma).S;
  assert.ok(Math.abs(prof.puntaje(icono, ri, 0, ctxRoma).S - sinTrampa * 0.6) < 1e-12);
  assert.equal(prof.premioPersona(0, 1), null); assert.equal(prof.premioPersona(3, 1, true), null);
  assert.ok(Math.abs(prof.premioPersona(3, 1) - 1) < 1e-12 && Math.abs(prof.premioPersona(3, 0) - 0.5) < 1e-12);
});

// ---------- tiempos ----------
const P1 = { id: 'a', lat: 41.9, lng: 12.5 }, P2 = { id: 'b', lat: 41.905, lng: 12.5 }, P3 = { id: 'c', lat: 41.905, lng: 12.51 };
await prueba('capa 0: simétrica, triangular, igual a la fórmula de app.js', () => {
  const t = tiempos.minutosCapa0;
  assert.equal(t(P1, P2, 'Roma'), t(P2, P1, 'Roma'));
  assert.ok(t(P1, P3, 'Roma') <= t(P1, P2, 'Roma') + t(P2, P3, 'Roma') + 1e-9);
  const km = tiempos.distM(P1, P2) * 1.3 / 1000; assert.ok(Math.abs(t(P1, P2, 'Roma') - km / 4.5 * 60) < 1e-9);
  assert.ok(t(P1, P2, 'Venecia', { Venecia: 2 }) > t(P1, P2, 'Roma'));
});
const el = (i, j, s) => ({ originIndex: i, destinationIndex: j, duration: s + 's', distanceMeters: s * 1.2, status: {}, condition: 'ROUTE_EXISTS' });
const nodosT = Array.from({ length: 5 }, (_, i) => ({ id: 'n' + i, lat: 41.9 + i * 0.002, lng: 12.5 }));
const simular = log => async cuerpo => {
  log.push(cuerpo); const r = [];
  cuerpo.origins.forEach((o, i) => cuerpo.destinations.forEach((d, j) => { r.push(el(i, j, 600 + 10 * i + j)); }));
  return r;
};
await prueba('Routes simulado: topes 625 y 100, cuerpo, lectura de duración', () => {
  const o = Array.from({ length: 25 }, (_, i) => ({ lat: 41 + i / 1000, lng: 12 }));
  assert.equal(tiempos.cuerpoMatriz(o, o, 'WALK').travelMode, 'WALK');
  assert.throws(() => tiempos.cuerpoMatriz(o, [...o, o[0]], 'WALK'));
  assert.throws(() => tiempos.cuerpoMatriz(o.slice(0, 11), o.slice(0, 10), 'TRANSIT'));
  assert.doesNotThrow(() => tiempos.cuerpoMatriz(o.slice(0, 10), o.slice(0, 10), 'TRANSIT'));
  const c = tiempos.cuerpoMatriz([{ placeId: 'X', lat: 1, lng: 2 }], [{ lat: 1, lng: 2 }]);
  assert.deepEqual(c.origins[0], { waypoint: { placeId: 'X' } }); assert.equal(c.destinations[0].waypoint.location.latLng.latitude, 1);
  assert.deepEqual(tiempos.leerMatriz([el(0, 1, 90), { originIndex: 0, destinationIndex: 2, status: { code: 5 } }, { originIndex: 1, destinationIndex: 0, condition: 'ROUTE_NOT_FOUND', duration: '5s' }]).map(x => [x.i, x.j, x.min]), [[0, 1, 1.5]]);
  for (const l of tiempos.planLotes(Array.from({ length: 30 }, (_, k) => [0, k + 1]), 'WALK')) assert.ok(l.origenes.length * l.destinos.length <= 625);
  for (const l of tiempos.planLotes(Array.from({ length: 250 }, (_, k) => [Math.floor(k / 25), k % 25]), 'TRANSIT')) assert.ok(l.origenes.length * l.destinos.length <= 100);
});
await prueba('matriz: Routes llena, caché evita repetir, cuota cuenta elementos', async () => {
  const log = [], cache = new tiempos.CacheTiempos(), cuota = new tiempos.Cuota();
  const r = await tiempos.matrizTiempos(nodosT, { ciudad: 'Roma', fetchRoutes: simular(log), cache, cuota });
  assert.equal(r.fuente[1], 1); assert.ok(Math.abs(r.min[1] - 601 / 60) < 1e-9 || r.min[1] > 0);
  assert.equal(cuota.usado, r.elementos); assert.ok(r.elementos >= 20 && r.elementos <= 25);
  const antes = log.length, r2 = await tiempos.matrizTiempos(nodosT, { ciudad: 'Roma', fetchRoutes: simular(log), cache, cuota });
  assert.equal(log.length, antes); assert.equal(r2.fuente[1], 2); assert.equal(r2.peticiones, 0);
});
await prueba('caché vence a las 24 h', () => {
  let t = 0; const c = new tiempos.CacheTiempos(() => t); c.set('a', 'b', { min: 3 });
  t = 23 * 3600e3; assert.ok(c.get('a', 'b')); t = 25 * 3600e3; assert.equal(c.get('a', 'b'), null);
  c.set('x', 'y', { min: 1 }); const c2 = tiempos.CacheTiempos.desde(JSON.parse(JSON.stringify(c)), () => t); assert.equal(c2.size, c.size);
});
await prueba('cuota: frena a 8 000, rueda de mes y vuelve a la capa 0', async () => {
  let d = new Date(Date.UTC(2027, 0, 31));
  const cuota = new tiempos.Cuota({ ahora: () => d, usado: 7990 }); const log = [];
  const r = await tiempos.matrizTiempos(nodosT, { ciudad: 'Roma', fetchRoutes: simular(log), cuota });
  assert.equal(log.length, 0); assert.equal(r.fallback, 'cuota'); assert.equal(r.fuente[1], 0);
  assert.ok(Math.abs(r.min[1] - tiempos.minutosCapa0(nodosT[0], nodosT[1], 'Roma')) < 1e-9);
  assert.equal(cuota.restante(), 10); d = new Date(Date.UTC(2027, 1, 1)); assert.equal(cuota.restante(), 8000);
  assert.equal(tiempos.Cuota.desde(JSON.parse(JSON.stringify(cuota)), () => d).usado, 0);
});
await prueba('sin red o red caída: capa 0 sin lanzar; pares lejanos no se piden', async () => {
  const a = await tiempos.matrizTiempos(nodosT, { ciudad: 'Roma' }); assert.equal(a.fallback, 'sin red'); assert.ok(a.min[1] > 0);
  const b = await tiempos.matrizTiempos(nodosT, { ciudad: 'Roma', fetchRoutes: async () => { throw new Error('x'); } }); assert.equal(b.fallback, 'error de red');
  const lejos = [{ id: 'p', lat: 41.9, lng: 12.5 }, { id: 'q', lat: 41.95, lng: 12.5 }]; const log = [];
  const c = await tiempos.matrizTiempos(lejos, { ciudad: 'Roma', fetchRoutes: simular(log) }); assert.equal(log.length, 0); assert.equal(c.fuente[1], 0);
  const f = tiempos.comoFuncion(nodosT, a, 'Roma'); assert.equal(f(nodosT[0], nodosT[0]), 0); assert.equal(f(nodosT[0], nodosT[1]), a.min[1]);
});

// ---------- solver ----------
function instancia(sem, nCand, { sinVentanas = false } = {}) {
  const r = mulberry(sem), ini = { lat: 41.9 + r() * 0.01, lng: 12.48 + r() * 0.01 };
  const cands = Array.from({ length: nCand }, (_, i) => {
    const tipo = r(), dur = 20 + Math.floor(r() * 70);
    let v = [[0, 1440]];
    if (!sinVentanas) {
      if (tipo < 0.25) v = [[9 * 60, 13 * 60]]; else if (tipo < 0.5) v = [[9 * 60, 12.5 * 60], [15 * 60, 19 * 60]];
      else if (tipo < 0.65) v = [[13 * 60 + r() * 120, 19 * 60]]; else if (tipo < 0.7) v = [[0, 5]];
      else v = [[8 * 60, 20 * 60]];
    }
    return { id: 'c' + i, lat: 41.89 + r() * 0.04, lng: 12.47 + r() * 0.05, premio: +(0.2 + r() * 1.3).toFixed(3), dur, ventanas: v };
  });
  return { ciudad: 'Roma', inicio: ini, t0: 9 * 60, tFin: 21 * 60, candidatos: cands, vetos: [] };
}
await prueba('50 instancias aleatorias: cero ventanas violadas (verificador independiente)', () => {
  for (let s = 1; s <= 50; s++) {
    const inst = instancia(s, 15 + (s % 21)); inst.vetos = s % 5 === 0 ? ['c1', 'c2'] : [];
    const r = resolverDia(inst, { semilla: s });
    const v = verificar(inst, r.paradas); assert.ok(v.ok, `semilla ${s}: ${v.errores.join('; ')}`);
    assert.ok(Math.abs(v.objetivo - r.objetivo) < 1e-6, `objetivo ${s}`);
    for (const p of r.paradas) assert.ok(!inst.vetos.includes(p.id));
    assert.ok(r.paradas.length > 0, 'ruta vacía en ' + s);
  }
});
await prueba('el verificador detecta ventana violada, teletransporte y regreso tarde', () => {
  const inst = instancia(3, 8, { sinVentanas: true }), r = resolverDia(inst);
  assert.ok(r.paradas.length >= 2 && verificar(inst, r.paradas).ok);
  const i1 = instancia(3, 8, { sinVentanas: true }); i1.candidatos.find(c => c.id === r.paradas[0].id).ventanas = [[0, 1]];
  assert.ok(!verificar(i1, r.paradas).ok);
  const tele = r.paradas.map(p => ({ ...p })); tele[1].inicio = tele[0].fin; tele[1].fin = tele[1].inicio + inst.candidatos.find(c => c.id === tele[1].id).dur;
  const i2 = instancia(3, 8, { sinVentanas: true }); i2.tiempo = () => 50; assert.ok(!verificar(i2, tele).ok);
  assert.ok(!verificar({ ...inst, tFin: 9 * 60 + 1 }, r.paradas).ok);
});
await prueba('el DP coincide con fuerza bruta para n ≤ 8', () => {
  for (let s = 100; s < 112; s++) {
    const nn = 3 + (s % 6), inst = instancia(s, nn); inst.tFin = 19 * 60;
    const ids = inst.candidatos.map(c => c.id); let mejor = 0;
    const rec = (usados, ruta) => {
      const v = objetivoDeOrden(inst, ruta); if (v === null) return; if (v > mejor) mejor = v;
      for (const id of ids) if (!usados.has(id)) { usados.add(id); ruta.push(id); rec(usados, ruta); ruta.pop(); usados.delete(id); }
    };
    rec(new Set(), []);
    const r = resolverDia(inst); assert.equal(r.metodo, 'dp');
    assert.ok(Math.abs(r.objetivo - mejor) < 1e-6, `n=${nn} dp=${r.objetivo} bruta=${mejor}`);
  }
});
await prueba('misma semilla, mismo resultado; obligatorio entra si cabe', () => {
  const inst = instancia(7, 25), a = resolverDia(inst, { semilla: 3, presupuestoMs: 1e9 }), b = resolverDia(inst, { semilla: 3, presupuestoMs: 1e9 });
  assert.deepEqual(a.paradas.map(p => p.id), b.paradas.map(p => p.id));
  const i2 = instancia(8, 20, { sinVentanas: true }); i2.candidatos[5].obligatorio = true; i2.candidatos[5].premio = 0.01;
  const r = resolverDia(i2); assert.ok(r.paradas.some(p => p.id === 'c5') && r.faltantes.length === 0);
});
await prueba('arranque en caliente y veto posterior', () => {
  const inst = instancia(9, 22, { sinVentanas: true }), r = resolverDia(inst);
  const ids = r.paradas.map(p => p.id), v = ids[1];
  const r2 = resolverDia({ ...inst, vetos: [v], inicial: ids });
  assert.ok(!r2.paradas.some(p => p.id === v) && verificar({ ...inst, vetos: [v] }, r2.paradas).ok);
});
await prueba('brecha de la heurística (ILS) contra el DP exacto, n = 14', () => {
  let suma = 0, k = 0, peor = 0;
  for (let s = 200; s < 215; s++) {
    const inst = instancia(s, 14), ex = resolverDia(inst, { maxDP: 14 }), he = resolverDia(inst, { maxDP: 0, semilla: s });
    assert.equal(he.metodo === 'dp', false); assert.ok(he.objetivo <= ex.objetivo + 1e-6);
    if (ex.objetivo > 0) { const g = (ex.objetivo - he.objetivo) / ex.objetivo; suma += g; k++; peor = Math.max(peor, g); }
  }
  console.log(`  brecha ILS vs DP exacto (n=14, 15 instancias): media ${(100 * suma / k).toFixed(2)} %, peor ${(100 * peor).toFixed(2)} %`);
  assert.ok(suma / k <= 0.02, 'brecha media > 2 %');
});
await prueba('p95 < 300 ms en node (20 a 40 candidatos)', () => {
  const t = [];
  for (let s = 300; s < 340; s++) { const inst = instancia(s, 20 + (s % 21)); const a = performance.now(); resolverDia(inst, { semilla: s }); t.push(performance.now() - a); }
  t.sort((a, b) => a - b); const p95 = t[Math.floor(t.length * 0.95)];
  console.log(`  solver: mediana ${t[20].toFixed(0)} ms, p95 ${p95.toFixed(0)} ms, máx ${t[t.length - 1].toFixed(0)} ms`);
  assert.ok(p95 < 300, 'p95 ' + p95);
});

// ---------- calibrar ----------
await prueba('Spearman: rangos con empates, perfecto, inverso, nulo', () => {
  assert.deepEqual(cal.rangos([10, 20, 20, 30]), [1, 2.5, 2.5, 4]);
  assert.ok(Math.abs(cal.spearman([1, 2, 3, 4], [10, 20, 30, 99]) - 1) < 1e-12);
  assert.ok(Math.abs(cal.spearman([1, 2, 3, 4], [4, 3, 2, 1]) + 1) < 1e-12);
  assert.equal(cal.spearman([1, 1, 1], [1, 2, 3]), null);
});
await prueba('NNLS: no negativo, suma 1, recupera pesos conocidos', () => {
  const r = mulberry(5), real = { alejamiento: 0.5, nicho: 0.3, idioma: 0, editorial: 0.2, precio: 0 };
  const items = Array.from({ length: 60 }, () => { const comp = Object.fromEntries(prof.CLAVES.map(k => [k, r()])); return { etiqueta: prof.CLAVES.reduce((s, k) => s + real[k] * comp[k], 0), calidad: 1, comp }; });
  const { pesos } = cal.ajustarPesos(items);
  assert.ok(Math.abs(prof.CLAVES.reduce((s, k) => s + pesos[k], 0) - 1) < 1e-12);
  for (const k of prof.CLAVES) { assert.ok(pesos[k] >= 0); assert.ok(Math.abs(pesos[k] - real[k]) < 0.05, `${k}=${pesos[k]}`); }
  assert.ok(cal.nnls([[1, 0], [0, 1], [1, 1]], [1, -1, 0.2]).every(v => v >= 0));
});
await prueba('calibrar: 30 lugares sintéticos → el ajuste no baja el Spearman; juego de 30', () => {
  const r = mulberry(11), lugares = [], ctx = { hotspots: HS['Roma'].hotspots, D_m: 700, ns: [] };
  for (let i = 0; i < 30; i++) {
    const h = HS['Roma'].hotspots[i % 13], d = r() * 0.015;
    const l = { id: 'L' + i, ciudad: 'Roma', lat: h.lat + d, lng: h.lng + d, rating: 4 + r() * 0.9, n: Math.floor(40 * Math.exp(r() * 7)), es_comida: true, precio_nivel: 1 + Math.floor(r() * 3), reviews: Array.from({ length: 5 }, () => ({ languageCode: r() < d * 60 ? 'it' : 'en' })) };
    const pr = prof.profundidad(l, ctx).comp.alejamiento + (r() - 0.5) * 0.3;
    l.etiqueta = pr < 0.35 ? 'turista' : pr < 0.75 ? 'mixto' : 'local'; lugares.push(l);
  }
  const out = cal.calibrar(lugares, { Roma: { hotspots: HS['Roma'].hotspots, D_m: 700 } });
  console.log(`  Spearman inicial ${out.spearmanInicial.toFixed(2)}, ajustado ${out.spearmanAjustado.toFixed(2)}, cruzado ${out.spearmanCruzado.toFixed(2)}`);
  assert.ok(out.spearmanAjustado >= out.spearmanInicial - 1e-9); assert.equal(out.n, 30);
  assert.ok(Math.abs(prof.CLAVES.reduce((s, k) => s + out.pesos[k], 0) - 1) < 1e-12);
  const juego = cal.armarJuego(lugares.map(l => ({ id: l.id, ciudad: l.ciudad, prof: prof.profundidad(l, ctx).prof })), 30);
  assert.equal(new Set(juego).size, 30);
});

console.log(`ok ${n} pruebas`);

// Regresión (verificador 9-dic): ids repetidos en inicial no duplican paradas; candidatos repetidos se rechazan.
{
  const { resolverDia: rd } = await import('../web/motor/solver.js');
  const cs = Array.from({ length: 25 }, (_, i) => ({ id: 'c' + i, lat: 41.89 + (i % 5) * 0.003, lng: 12.47 + Math.floor(i / 5) * 0.003, premio: 1 + (i % 3), dur: 30, ventanas: [[9 * 60, 21 * 60]] }));
  const inst = { ciudad: 'Roma', inicio: { id: 'h', lat: 41.9, lng: 12.48 }, t0: 9 * 60, tFin: 22 * 60, candidatos: cs, vetos: [], inicial: ['c1', 'c2', 'c1', 'c1', 'zz'] };
  const r = rd(inst, { semilla: 3 });
  const ids = r.paradas.map(p => p.id ?? p);
  if (new Set(ids).size !== ids.length) throw new Error('parada repetida con inicial duplicado');
  let lanzo = false; try { rd({ ...inst, inicial: undefined, candidatos: [...cs, cs[0]] }); } catch { lanzo = true; }
  if (!lanzo) throw new Error('no rechazó candidatos repetidos');
  console.log('ok regresión ids repetidos');
}
