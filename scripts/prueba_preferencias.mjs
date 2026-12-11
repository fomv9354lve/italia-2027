import assert from 'node:assert';
import * as P from '../web/motor/preferencias.js';
import { turnoEmpate } from '../web/reglas.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m = 'eq') => { assert.deepStrictEqual(a, b, m); n++; };
const L = (id, atributos, extra = {}) => ({ id, atributos, ...extra });

// --- Bradley-Terry: ♥ sube el atributo, baja la varianza, no muta el original
let lau = P.crearPerfil({ vetos: ['tanque'], gustos: ['vegetariano', 'cerca'] });
const A = L('a', ['pasta', 'vegetariano']), B = L('b', ['carne', 'lejos']), C = L('c', ['pizza']);
const antes = JSON.stringify(lau);
const l2 = P.actualizarCorazon(lau, A, [B, C]);
eq(JSON.stringify(lau), antes, 'inmutable');
ok(l2.w.pasta.m > 0 && l2.w.carne.m < 0, 'pasta sube, carne baja');
ok(l2.w.vegetariano.v < 1 && l2.w.pasta.v < 1, 'varianza baja');
ok(P.utilidad(l2, A) > P.utilidad(l2, B));
// duelo repetido converge sin explotar
let p = P.crearPerfil(); for (let i = 0; i < 50; i++) p = P.actualizarDuelo(p, A, B);
ok(Number.isFinite(p.w.pasta.m) && p.w.pasta.m < 5 && p.w.pasta.v > 0, 'estable');
// duelo con atributos iguales no cambia nada
const q = P.actualizarDuelo(P.crearPerfil(), L('x', ['k']), L('y', ['k'])); eq(q.w, {}, 'atributos comunes se cancelan');
// ✕: veto duro a la segunda repetición de un atributo raro
let o = P.crearPerfil(); const pecera = L('p', ['pecera']);
o = P.actualizarEquis(o, pecera, [A, B, C]); ok(!o.vetos.includes('pecera'));
o = P.actualizarEquis(o, L('p2', ['pecera']), [A, B, C]); ok(o.vetos.includes('pecera'), 'veto tras 2');
ok(P.esVetado(o, L('z', ['pecera'])) && P.utilidadVeto(o, L('z', ['pecera'])) === -Infinity);
ok(P.esVetado(lau, L('t', [], { tanque: true })), 'tanque del perfil');
// ✕ de atributo común no cuenta
let o2 = P.crearPerfil(); for (let i = 0; i < 3; i++) o2 = P.actualizarEquis(o2, L('u' + i, ['pasta', 'raro']), [L('v', ['pasta']), L('w', ['pasta'])]);
ok(!o2.vetos.includes('pasta') && o2.vetos.includes('raro'));

// --- Thompson: vetados al fondo, determinista con semilla, explora con incertidumbre
const lugs = [A, B, C, L('t', ['tanque'])];
const ord = P.ordenarThompson(lau, lugs, P.rngSemilla(7));
eq(ord[ord.length - 1].id, 't'); eq(ord.map(x => x.id), P.ordenarThompson(lau, lugs, P.rngSemilla(7)).map(x => x.id));
let primero = {}; for (let s = 0; s < 300; s++) { const f = P.ordenarThompson(P.crearPerfil(), [B, C], P.rngSemilla(s))[0].id; primero[f] = (primero[f] || 0) + 1; }
ok(primero.b > 60 && primero.c > 60, 'prior vacío explora ambos');
let fuerte = P.crearPerfil(); for (let i = 0; i < 30; i++) fuerte = P.actualizarDuelo(fuerte, C, B);
let cuenta = 0; for (let s = 0; s < 200; s++) if (P.ordenarThompson(fuerte, [B, C], P.rngSemilla(s))[0].id === 'c') cuenta++;
ok(cuenta > 190, 'con datos explota');
ok(P.muestraUtilidad(lau, L('t', ['tanque']), P.rngSemilla(1)) === -Infinity);

// --- Nash
const uO = { a: 3, b: 9, c: 6, d: 8 }, uL = { a: 8, b: 1, c: 6, d: -Infinity };
const cand = ['a', 'b', 'c', 'd'].map(id => L(id, []));
let f = P.ordenarNash(cand, l => uO[l.id], l => uL[l.id], { osv: 0, lau: 0 });
eq(f.map(x => x.lugar.id), ['c', 'a', 'b', 'd']); // c=36, a=24, b=9, d veto
ok(f[3].veto && f[3].score === -Infinity);
// invariante a la escala de la otra persona
f = P.ordenarNash(cand, l => uO[l.id], l => uL[l.id] * 100, { osv: 0, lau: 0 }); eq(f.map(x => x.lugar.id), ['c', 'a', 'b', 'd']);
// desacuerdo: si lau solo (7) vale más que c (6), c deja de ser conjunto
f = P.ordenarNash(cand, l => uO[l.id], l => uL[l.id], { osv: 0, lau: 7 });
eq(f[0].lugar.id, 'a'); ok(f.find(x => x.lugar.id === 'c').separar);
ok(!P.proponerSeparados(f));
f = P.ordenarNash(cand, l => uO[l.id], l => uL[l.id], { osv: 9, lau: 9 }); ok(P.proponerSeparados(f), 'todo bajo el desacuerdo: separados');
// dos ganancias negativas no deben ganar por producto positivo
f = P.ordenarNash([L('m', []), L('n', [])], l => (l.id === 'm' ? -3 : 5), l => (l.id === 'm' ? -3 : 5), { osv: 0, lau: 0 }); eq(f[0].lugar.id, 'n');
// con perfiles
f = P.ordenarNash([A, B], lau, P.crearPerfil({ gustos: ['carne'] }), { osv: -5, lau: -5 }); ok(f.length === 2 && f.every(x => Number.isFinite(x.score)));

// --- Libro de concesiones
eq(P.costoCeder([10, 5, 0], 0), 0); eq(P.costoCeder([10, 5, 0], 1), 0.5); eq(P.costoCeder([10, 5, 0], 2), 1);
eq(P.costoCeder([5, 5], 1), 0); eq(P.costoCeder([10, -Infinity, 0], 2), 1);
const sl = (d, q, t) => ({ id: d + q, decidido_por: q, editado: '2027-01-0' + d, ...(t != null ? { costo_cesion: t } : {}) });
eq(P.proximoDecide([]), turnoEmpate([])); eq(P.proximoDecide([]), null); eq(P.proximoDecide([], { primero: 'lau' }), turnoEmpate([], 'lau')); eq(P.proximoDecide([], { primero: 'lau' }), 'lau');
// equivalencia con el caso simple: costos iguales y alternancia
for (const sec of [['osv'], ['lau'], ['osv', 'lau'], ['lau', 'osv'], ['osv', 'lau', 'osv'], ['lau', 'osv', 'lau', 'osv']]) {
  const s = sec.map((q, i) => sl(i + 1, q)); eq(P.proximoDecide(s), turnoEmpate(s), sec.join());
}
// diferencia intencional: osv decidió dos veces, lau una -> lau cedió 2, osv 1 -> decide lau (turnoEmpate daría osv)
const dos = [sl(1, 'osv'), sl(2, 'osv'), sl(3, 'lau')]; eq(P.proximoDecide(dos), 'lau'); eq(turnoEmpate(dos), 'osv');
// costos desiguales: lau cedió poco (0.1) y osv cedió mucho (0.9) -> decide osv, aunque osv decidió el último (turnoEmpate daría lau)
const des = [sl(1, 'lau', 0.9), sl(2, 'osv', 0.1)]; eq(P.libroDeConcesiones(des), { osv: 0.9, lau: 0.1 }); eq(P.proximoDecide(des), 'osv'); eq(turnoEmpate(des), 'lau');
const des2 = [sl(1, 'lau', 0.9), sl(2, 'osv', 0.1), sl(3, 'lau', 0.05)]; eq(P.proximoDecide(des2), 'osv');
const des3 = [sl(1, 'osv', 0.9), sl(2, 'lau', 0.1)]; eq(P.proximoDecide(des3), 'lau');
// libro empatado -> alternancia
eq(P.proximoDecide([sl(1, 'osv', 0.5), sl(2, 'lau', 0.5)]), 'osv');

// --- Piso de confianza
const w1 = P.pisoWilson(4.8, 40), w2 = P.pisoWilson(4.6, 1799);
ok(w2 > w1, `4.6/1799 (${w2.toFixed(2)}) > 4.8/40 (${w1.toFixed(2)})`);
ok(P.pisoWilson(4.8, 40) < 4.8 && P.pisoWilson(4.6, 1799) < 4.6 && P.pisoWilson(4.6, 1799) > 4.5);
ok(P.pisoWilson(5, 3) < P.pisoWilson(5, 300)); eq(P.pisoWilson(4.5, 0), 1);
ok(P.calificacionBayes(4.6, 1799) > P.calificacionBayes(4.8, 40)); eq(P.calificacionBayes(5, 0), 4.3);
eq([{ r: 4.8, n: 40 }, { r: 4.6, n: 1799 }].sort((a, b) => P.comparaCalificaciones({ rating: a.r, n: a.n }, { rating: b.r, n: b.n }))[0].n, 1799);
ok(P.pisoWilson(5, 100000) > 4.99 && P.pisoWilson(1, 10) >= 1);

// --- Cuota del organizador
const veg = L('v', ['vegetariano']), carne = L('c', ['carne']), mar = L('m', ['mariscos']), trampa = L('t', ['mariscos'], { veredicto: 'TRAMPA' });
const dia = (d, c, e) => [{ momento: 'desayuno', opciones: d }, { momento: 'comida', opciones: c }, { momento: 'cena', opciones: e }];
let r = P.cuotaDia(dia([veg], [carne, veg], [mar]));
eq([r.estado, r.posibles, r.obligar.sort()], ['posible', 2, ['cena', 'comida']]);
r = P.cuotaDia(dia([carne], [veg], [veg, mar])); eq(r.estado, 'posible'); // desayuno cumple: basta una de comida/cena
eq(P.cuotaDia(dia([carne], [carne, veg], [carne])).obligar, []); // holgura
r = P.cuotaDia(dia([veg], [veg], [mar])); eq(r.estado, 'imposible'); eq(r.falta, 2);
r = P.cuotaDia(dia([veg], [carne], [trampa])); eq(r.estado, 'imposible', 'trampa no cuenta');
r = P.cuotaDia([{ momento: 'desayuno', opciones: [veg] }, { momento: 'comida', opciones: [carne], elegido: carne }, { momento: 'cena', opciones: [mar], elegido: mar }]); eq(r.estado, 'cumple');
r = P.cuotaDia([{ momento: 'desayuno', opciones: [] }, { momento: 'comida', opciones: [carne, veg], elegido: veg }, { momento: 'cena', opciones: [mar, veg] }]); eq(r.estado, 'imposible'); // comida ya elegida sin proteína
// la restricción filtra solo cuando es obligatoria
const sd = dia([veg], [carne, veg], [mar, veg]);
eq(P.filtrarPorCuota(sd, 'comida').map(x => x.id), ['c']); eq(P.filtrarPorCuota(sd, 'cena').map(x => x.id), ['m']); eq(P.filtrarPorCuota(sd, 'desayuno').map(x => x.id), ['v']);
const sd2 = dia([carne], [carne, veg], [mar, veg]); eq(P.filtrarPorCuota(sd2, 'comida').length, 2);
// la otra persona veta mariscos de tanque: esa cena ya no cuenta como opción
const lauT = P.crearPerfil({ vetos: ['tanque'] });
r = P.cuotaDia(dia([veg], [carne], [L('pt', ['mariscos', 'tanque'])]), { perfilLau: lauT }); eq(r.estado, 'imposible');
ok(P.ofreceProteina(L('x', [], { proteina: true })) && !P.ofreceProteina(veg));
console.log('ok', n);
