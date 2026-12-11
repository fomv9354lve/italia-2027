import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import * as D from '../web/motor/duelos.js';
import { votosVisibles, otroYaVoto, resultadoSellado, resultado } from '../web/reglas.js';
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m); n++; };

const recos = JSON.parse(readFileSync(new URL('../datos/recomendaciones.json', import.meta.url)));
const L = D.elegibles(recos, [{ id: 'cena-x', nombre: 'Cena X', ciudad: 'Roma', tipo: 'comida' }, { id: 'tr', nombre: 'Trampa', ciudad: 'Roma', tipo: 'comida', veredicto: 'TRAMPA' }]);
// El total sigue a los datos (eran 24 recomendaciones cuando se escribió; el 9-dic pasaron a 55): todas las recomendaciones más la cena, y la trampa fuera.
const nRecos = (Array.isArray(recos) ? recos : Object.values(recos).find(Array.isArray)).length;
ok(nRecos >= 24 && L.length === nRecos + 1 && L.some(l => l.id === 'cena-x') && !L.some(l => l.id === 'tr'), 'elegibles sin trampa');

// Semanas
const S = D.semanas(); eq(S[0], '2026-12-14'); ok(S.at(-1) <= '2027-04-30' && S.length >= 20, 'semanas dic-abr'); ok(S.every(s => new Date(s + 'T00:00:00Z').getUTCDay() === 1), 'todas lunes');
eq(D.semanaDe('2026-12-20'), '2026-12-14');

// Generación: 2 o 3, sin pares ni lugares repetidos en la semana, reproducible
const cal = D.generarCalendario(L);
const porSem = {}; for (const d of cal) (porSem[d.semana] ||= []).push(d);
ok(Object.keys(porSem).length === S.length, 'todas las semanas tienen duelos');
ok(Object.values(porSem).every(x => x.length >= 2 && x.length <= 3), '2 o 3 por semana');
for (const x of Object.values(porSem)) { const ids = x.flatMap(d => [d.a_lugar, d.b_lugar]); ok(new Set(ids).size === ids.length, 'sin lugar repetido en la semana'); ok(x.filter(d => d.mostrar_otro_primero).length === 1, 'un solo «ver al otro» por semana'); }
const pares = cal.map(d => [d.a_lugar, d.b_lugar].sort().join('|')); ok(new Set(pares).size === pares.length, 'sin pares repetidos');
ok(cal.every(d => d.a_lugar !== d.b_lugar && L.some(l => l.id === d.a_lugar) && L.some(l => l.id === d.b_lugar)), 'lugares reales');
eq(D.generarCalendario(L), cal, 'reproducible'); ok(JSON.stringify(D.generarCalendario(L, { semilla: 'otra' })) !== JSON.stringify(cal), 'otra semilla, otro calendario');
ok(cal.some(d => d.orden_aleatorio) && cal.some(d => !d.orden_aleatorio), 'orden aleatorizado');
eq(D.generarCalendario(L, { existentes: cal }).length, 0, 'no regenera semanas existentes');
// Equilibrio: ningún lugar domina
const uso = {}; for (const d of cal) for (const id of [d.a_lugar, d.b_lugar]) uso[id] = (uso[id] || 0) + 1;
ok(Math.max(...Object.values(uso)) <= Math.ceil(cal.length * 2 / L.length) + 3, 'uso equilibrado ' + Math.max(...Object.values(uso)));
ok(D.generarSemana('2026-12-14', L, { n: 2 }).length === 2 && D.generarSemana('2026-12-14', L, { n: 3 }).length === 3, 'n explícito');
ok(D.generarSemana('2026-12-14', L.slice(0, 1), { n: 2 }).length === 0, 'sin lugares suficientes no inventa');

// Vista sellada y respuesta
const du = { id: 'd1', semana: '2026-12-14', a_lugar: 'p', b_lugar: 'q', orden_aleatorio: true, mostrar_otro_primero: false };
eq(D.vistaDuelo(du, [], 'osv').orden.map(x => x.lado), ['b', 'a']);
const rLau = { duelo_id: 'd1', rol: 'lau', eleccion: 'a', ms: 900, vio_otro: false, t: '2026-12-15T10:00:00Z' };
eq(D.vistaDuelo(du, [rLau], 'osv').otro, null, 'sellado: no ve al otro sin responder');
eq(D.vistaDuelo({ ...du, mostrar_otro_primero: true }, [rLau], 'osv').otro, 'a', 'ver primero: sí lo ve');
const r2 = { ...rLau, rol: 'osv', eleccion: 'b', t: '2026-12-15T11:00:00Z' };
const v = D.vistaDuelo(du, [rLau, r2], 'osv'); ok(v.cerrado && v.otro === 'a' && v.mia === 'b', 'cerrado se revela');
eq(D.armarRespuesta({ ...du, mostrar_otro_primero: true }, 'osv', 'a', 1234.6, [rLau]), { duelo_id: 'd1', rol: 'osv', eleccion: 'a', ms: 1235, vio_otro: true });
assert.throws(() => D.armarRespuesta(du, 'osv', 'z', 1)); n++;

// Resumen y complacencia con datos simulados
const lug = [{ id: 'p', nombre: 'Pantheon', ciudad: 'Roma', tipo: 'arte' }, { id: 'q', nombre: 'Coppedè', ciudad: 'Roma', tipo: 'arquitectura' }];
const ds = [], rs = [];
for (let i = 0; i < 20; i++) {
  const vio = i % 2 === 0, sem = i < 10 ? '2026-12-14' : '2027-01-11';
  ds.push({ id: 'x' + i, semana: sem, a_lugar: 'p', b_lugar: 'q', orden_aleatorio: false, mostrar_otro_primero: vio });
  rs.push({ duelo_id: 'x' + i, rol: 'lau', eleccion: 'a', ms: 1000 + i, vio_otro: false, t: '2026-12-15T10:00:00Z' });
  // el organizador responde segundo; si ve al otro, copia a la otra persona siempre; si no, elige b salvo 1 de 10
  rs.push({ duelo_id: 'x' + i, rol: 'osv', eleccion: vio ? 'a' : (i % 10 === 1 ? 'a' : 'b'), ms: 2000, vio_otro: vio, t: '2026-12-15T11:00:00Z' });
}
const m = D.resumenMensual(ds, rs, lug, '2026-12'); ok(m.n === 10 && m.coinciden === 6, 'mes diciembre ' + m.coinciden); ok(m.texto.includes('diciembre de 2026') && m.texto.includes('Pantheon'), m.texto);
ok(m.por_tipo.length === 2 && m.por_ciudad[0].ciudad === 'Roma', 'por tipo y ciudad');
ok(D.resumenMensual(ds, rs, lug).n === 20, 'sin mes = todo');
ok(D.resumenMensual([], [], lug, '2027-02').texto.startsWith('Todavía no'), 'mes vacío');
const c = D.complacencia(ds, rs);
ok(c.osv.suficiente && c.osv.p_vio === 1 && c.osv.p_no === 0.2 && Math.abs(c.osv.dif - 0.8) < 1e-9, JSON.stringify(c.osv)); ok(c.texto.includes('complacencia'), c.texto);
ok(c.lau.n_vio === 0 && c.lau.dif === null, 'Mia nunca respondió segunda: sin dato');
ok(D.complacencia(ds.slice(0, 2), rs.slice(0, 4)).texto.startsWith('Aún no alcanza'), 'pocos datos no concluye');
// Sin efecto: mismos resultados con o sin ver
const rs0 = rs.map(r => r.rol === 'osv' ? { ...r, eleccion: 'b' } : r); const c0 = D.complacencia(ds, rs0);
ok(c0.osv.dif === 0 && /azar|igual/.test(c0.texto), c0.texto);

// Voto sellado
const V = [{ slot_id: 's1', lugar_id: 'a', rol: 'lau', valor: 'si' }, { slot_id: 's2', lugar_id: 'b', rol: 'lau', valor: 'si' }, { slot_id: 's1', lugar_id: 'a', rol: 'osv', valor: 'veto' }];
eq(votosVisibles(V, 's1', 'osv').length, 3, 'votó: ve todo');
eq(votosVisibles(V.slice(0, 2), 's1', 'osv').map(v => v.slot_id), ['s2'].concat([]).filter(Boolean), 'no votó en s1: oculto lo de Mia en s1, s2 visible');
eq(votosVisibles(V.slice(0, 2), 's2', 'osv').map(v => v.slot_id), ['s1'], 'cada slot por separado... s1 de Mia sí se oculta en s2? no: solo se sella s2');
eq(votosVisibles(V.slice(0, 2), 's1', null).map(v => v.slot_id), ['s2'], 'sin yo: todo sellado en el slot');
eq(otroYaVoto(V.slice(0, 2), 's1', 'osv'), null); eq(otroYaVoto(V, 's1', 'osv'), true); eq(otroYaVoto(V.slice(2), 's1', 'osv'), false);
const slot = { id: 's1' }, C = [{ slot_id: 's1', lugar_id: 'a' }];
eq(resultadoSellado(slot, C, V.slice(0, 1), 'lau', 'osv').tipo, 'sin_votos', 'sellado: Teo aún no ve el ♥ de Mia');
eq(resultadoSellado(slot, C, V, 'lau', 'osv'), resultado(slot, C, V, 'lau'), 'tras votar = resultado normal');
eq(votosVisibles(undefined, 's1', 'osv'), []);
console.log('ok', n);
