// Ola 4 · «Margen»: los 16 casos de aceptación del dictamen, uno por uno, sobre fixtures SINTÉTICOS.
// Uso: node scripts/prueba_ola4_margen.mjs → termina en «ok N comprobaciones». Los casos 12 y 15 de interfaz van en prueba_ola4_margen.py.
import assert from 'node:assert/strict';
import { evaluar, instante, formatoInstante, firma, reevaluar, crearSesion, alternativaDirecta, contextoDesdePlan, SUPUESTOS, ENSANCHE_ESTIMADO, tipoDeAncla } from '../web/motor/margen.js';
import { textoMargen, veredicto } from '../web/margen_ui.js';
import { setIdioma } from '../web/reglas.js';

let n = 0;
const caso = (id, f) => { try { f(); n++; console.log('  ok', id); } catch (e) { console.error('FALLA', id, '\n', e.stack); process.exit(1); } };
const D = 5, t = h => instante({ d: D, h });
const congelar = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(congelar); } return o; };
// Fixture base: A=19:45, B=20:00, R=20:30, T=15, M=10 → límite de la reserva 20:05. Mismo día y zona.
const actor = (id, h, extra = {}) => ({ id, nombre: id === 'A' ? 'Teo' : 'Mia', llegada: typeof h === 'string' ? { d: D, h } : h, modo: 'continuo', evidencia: 'verificada', ...extra });
const base = (o = {}) => congelar({ zona: 'Europe/Rome', actores: [actor('A', '19:45'), actor('B', '20:00')], encuentro: null,
  reserva: { R: { d: D, h: '20:30' }, nombre: 'Cena', T: { min: 15, fuente: 'dado' }, colchon: 10 }, ...o });
const reserva = r => r.compromisos.find(c => c.id === 'reserva'), encuentro = r => r.compromisos.find(c => c.id === 'encuentro');

caso('00 aritmética de instantes y día al cruzar medianoche', () => {
  assert.equal(instante({ d: 5, h: '19:45' }), 5 * 1440 + 19 * 60 + 45);
  assert.deepEqual(formatoInstante(instante({ d: 6, h: '00:25' })), { d: 6, h: '00:25' });
  assert.equal(instante({ d: 5, h: '25:00' }), null); assert.equal(instante({ d: 5, h: '19:45', ambigua: true }), null);
});

caso('01 base: reserva con 5 min de margen conjunto; A 20 min individual, B 5', () => {
  const r = evaluar(base()), c = reserva(r);
  assert.equal(c.limite, t('20:05')); assert.equal(c.estado, 'cabe');
  assert.deepEqual(c.margen_conjunto, { min: 5, max: 5 });
  assert.equal(c.por_actor.A.margen.min, 20); assert.equal(c.por_actor.B.margen.min, 5);
  assert.equal(c.por_actor.A.puede_quedarse_min, 20); assert.equal(c.por_actor.B.puede_quedarse_min, 5);
  assert.equal(r.resultado, 'cabe'); assert.equal(r.hora_exacta, true);
});

caso('02 A +15: ambos llegan 20:00, margen conjunto 5', () => {
  const r = evaluar(base(), { A: 15 }), c = reserva(r);
  assert.equal(c.por_actor.A.llegada.lo, t('20:00')); assert.equal(c.por_actor.B.llegada.lo, t('20:00'));
  assert.deepEqual(c.margen_conjunto, { min: 5, max: 5 }); assert.equal(c.estado, 'cabe');
});

caso('03 B +15: rebasa por 10 el límite con colchón; llegada física 20:30 (consume colchón, no pierde reserva)', () => {
  const c = reserva(evaluar(base(), { B: 15 }));
  assert.equal(c.por_actor.B.llegada.lo, t('20:15'));
  assert.equal(c.estado, 'rebasa'); assert.equal(c.margen_conjunto.min, -10);
  assert.equal(c.fisico.llegada.hi, t('20:30')); assert.equal(c.fisico.margen.min, 0);
  assert.equal(c.tipo_rebasa, 'consume_colchon'); assert.equal(c.fisico.pierde_reserva, 'no'); assert.equal(c.colchon_consumido, 10);
});

caso('04 A +20 y luego +21 en dos simulaciones: justo en el límite y exceso de 1, ambas desde el mismo itinerario', () => {
  const ctx = base(), antes = firma(ctx);
  const a = reserva(evaluar(ctx, { A: 20 })), b = reserva(evaluar(ctx, { A: 21 }));
  assert.equal(a.margen_conjunto.min, 0); assert.equal(a.justo, true); assert.equal(a.estado, 'cabe');
  assert.equal(b.margen_conjunto.min, -1); assert.equal(b.estado, 'rebasa');
  // partir de la base otra vez da lo mismo que la primera vez (no acumula)
  assert.deepEqual(reserva(evaluar(ctx, { A: 20 })).margen_conjunto, a.margen_conjunto); assert.equal(firma(ctx), antes);
});

caso('05 B ya llega 20:12 y A +5: exceso previo de 7; la demora de A no lo agrava', () => {
  const ctx = base({ actores: [actor('A', '19:45'), actor('B', '20:12')] }), c = reserva(evaluar(ctx, { A: 5 }));
  assert.equal(c.margen_conjunto.min, -7);
  assert.deepEqual(c.conflicto_previo, { exceso_min: 7, culpables: ['B'] });
  assert.equal(c.efecto_incremental.min, 0); assert.equal(c.agrava, false);
  assert.equal(c.por_actor.A.otro_cumple, false); assert.equal(c.por_actor.A.puede_quedarse_min, null);
});

caso('06 encuentro 19:50 tolerancia 0, ambos 19:45, A +15: A llega 20:00; rebasa el encuentro por 10 y la reserva conserva 5', () => {
  const ctx = base({ actores: [actor('A', '19:45'), actor('B', '19:45')], encuentro: { h: { d: D, h: '19:50' }, tolerancia: 0, nombre: 'Punto' } });
  const r = evaluar(ctx, { A: 15 });
  assert.equal(r.compromisos.find(c => c.id === 'encuentro').por_actor.A.llegada.lo, t('20:00'));
  assert.equal(encuentro(r).estado, 'rebasa'); assert.equal(encuentro(r).margen_conjunto.min, -10);
  assert.equal(reserva(r).estado, 'cabe'); assert.equal(reserva(r).margen_conjunto.min, 5);
  assert.equal(r.principal, 'encuentro'); assert.equal(r.conjunto.vinculante, 'encuentro'); assert.equal(r.conjunto.limite_efectivo, t('19:50'));
  assert.equal(r.conjunto.margen.min, -10); // el colchón entra una sola vez: el límite efectivo es el menor, no una suma
});

caso('07 B llega entre 20:00 y 20:12: la ventana cruza el límite, margen entre -7 y +5', () => {
  const c = reserva(evaluar(base({ actores: [actor('A', '19:45'), actor('B', { min: { d: D, h: '20:00' }, max: { d: D, h: '20:12' } })] })));
  assert.deepEqual(c.margen_conjunto, { min: -7, max: 5 }); assert.equal(c.estado, 'podria_afectar'); assert.equal(c.justo, false);
});

caso('08 B llega entre 20:08 y 20:12: todo el intervalo consume más colchón; no se afirma pérdida cierta de la reserva', () => {
  const c = reserva(evaluar(base({ actores: [actor('A', '19:45'), actor('B', { min: { d: D, h: '20:08' }, max: { d: D, h: '20:12' } })] })));
  assert.deepEqual(c.margen_conjunto, { min: -7, max: -3 }); assert.equal(c.estado, 'rebasa');
  assert.deepEqual(c.fisico.margen, { min: 3, max: 7 }); assert.equal(c.fisico.pierde_reserva, 'no'); assert.equal(c.tipo_rebasa, 'consume_colchon');
});

caso('09 sin ruta o con estimación en línea recta: sin predicción puntual', () => {
  const sinRuta = reserva(evaluar(base({ reserva: { R: { d: D, h: '20:30' }, T: { min: 15, fuente: 'desconocido' }, colchon: 10 } })));
  assert.equal(sinRuta.estado, 'indeterminado'); assert.equal(sinRuta.motivo, 'sin_ruta'); assert.equal(sinRuta.margen_conjunto, null);
  const recta = evaluar(base({ actores: [actor('A', '19:45', { evidencia: 'recta' }), actor('B', '20:00', { evidencia: 'recta' })] }));
  const c = reserva(recta);
  assert.equal(c.estado, 'estimado', 'una estimación en línea recta nunca es «cabe» a secas'); assert.equal(c.lectura, 'cabe'); assert.equal(c.fuente_dudosa, true);
  assert.equal(recta.hora_exacta, false); assert.equal(recta.procedencia.peor, 'recta'); assert.notEqual(recta.resultado, 'cabe');
  const sinT = reserva(evaluar(base({ reserva: { R: { d: D, h: '20:30' }, colchon: 10 } })));
  assert.equal(sinT.estado, 'indeterminado'); assert.ok(sinT.faltan.some(f => f.campo === 'reserva_tramo'));
  const vencido = reserva(evaluar(base({ actores: [actor('A', '19:45', { evidencia: 'guardada', vigente: false }), actor('B', '20:00')] })));
  assert.equal(vencido.motivo, 'dato_vencido');
  const guardada = reserva(evaluar(base({ actores: [actor('A', '19:45', { evidencia: 'guardada' }), actor('B', '20:00')] })));
  assert.equal(guardada.estado, 'cabe');
});

caso('10 encuentro 23:55, reserva 00:25 del día siguiente, T=15, M=5: la reserva conserva 10 y el encuentro cae justo', () => {
  const ctx = congelar({ actores: [actor('A', '23:55'), actor('B', '23:55')], encuentro: { h: { d: D, h: '23:55' }, tolerancia: 0 },
    reserva: { R: { d: D + 1, h: '00:25' }, T: { min: 15, fuente: 'dado' }, colchon: 5 } });
  const r = evaluar(ctx);
  assert.equal(reserva(r).limite, instante({ d: D + 1, h: '00:05' })); assert.equal(reserva(r).margen_conjunto.min, 10);
  assert.deepEqual(formatoInstante(reserva(r).limite), { d: D + 1, h: '00:05' });
  assert.equal(encuentro(r).margen_conjunto.min, 0); assert.equal(encuentro(r).justo, true);
  assert.equal(r.conjunto.vinculante, 'encuentro'); assert.equal(r.conjunto.margen.min, 0);
  // una demora que cruza medianoche conserva el día
  const r2 = evaluar(ctx, { A: 10 }); assert.deepEqual(formatoInstante(reserva(r2).por_actor.A.llegada.lo), { d: D + 1, h: '00:05' });
});

caso('11 A demora 5 min y pierde un tren por hora: se recalcula con el nuevo servicio, o es indeterminado', () => {
  const tren = (salidas) => actor('A', null, { modo: 'servicio', listo: { d: D, h: '19:30' }, servicio: { salidas, duracion_min: 15 } });
  const horas = ['19:30', '20:30', '21:30'].map(h => ({ d: D, h }));
  const ctx = base({ actores: [tren(horas), actor('B', '20:00')] });
  assert.equal(reserva(evaluar(ctx)).por_actor.A.llegada.lo, t('19:45'));
  const c = reserva(evaluar(ctx, { A: 5 }));
  assert.equal(c.por_actor.A.llegada.lo, t('20:45'), 'tomó el tren de las 20:30, no 19:50');
  assert.equal(c.estado, 'rebasa'); assert.equal(c.margen_conjunto.min, -40);
  const sinMas = reserva(evaluar(base({ actores: [tren([{ d: D, h: '19:30' }]), actor('B', '20:00')] }), { A: 5 }));
  assert.equal(sinMas.estado, 'indeterminado'); assert.equal(evaluar(base({ actores: [tren([{ d: D, h: '19:30' }]), actor('B', '20:00')] }), { A: 5 }).faltan[0].motivo, 'sin_servicio');
  const sinHorario = evaluar(base({ actores: [actor('A', null, { modo: 'servicio', listo: { d: D, h: '19:30' } }), actor('B', '20:00')] }), { A: 5 });
  assert.equal(sinHorario.resultado, 'indeterminado'); assert.ok(sinHorario.faltan.some(f => f.campo.startsWith('servicio_salidas')));
  const desconocido = evaluar(base({ actores: [actor('A', '19:45', { modo: 'desconocido' }), actor('B', '20:00')] }), { A: 5 });
  assert.equal(desconocido.resultado, 'indeterminado'); assert.ok(desconocido.faltan.some(f => f.motivo === 'no_se_traslada'));
});

caso('12 otra persona cambia el compromiso con el detalle abierto: se invalida y se recalcula con la versión vigente (lógica pura)', () => {
  const v1 = base(), ses = crearSesion(v1);
  assert.equal(reevaluar(ses, v1, { A: 15 }).obsoleta, false);
  const v2 = base({ reserva: { R: { d: D, h: '20:20' }, T: { min: 15, fuente: 'dado' }, colchon: 10 } });
  const r = reevaluar(ses, v2, { A: 15 });
  assert.equal(r.obsoleta, true); assert.equal(reserva(r.resultado).hora, t('20:20')); assert.equal(reserva(r.resultado).margen_conjunto.min, -5);
  assert.notEqual(r.sesion.firma, ses.firma); assert.equal(firma(v1), ses.firma, 'el contexto viejo no se tocó');
});

caso('13 datos antiguos: sin participantes, sin colchón o sin encuentro identificable → falta nombrada, magnitud parcial rotulada, sin identidad por defecto', () => {
  const sinPart = evaluar(base({ actores: [actor('A', '19:45')] })); assert.equal(sinPart.resultado, 'indeterminado'); assert.equal(sinPart.faltan[0].campo, 'participantes');
  assert.equal(evaluar(base({ actores: [{ ...actor('A', '19:45'), id: '' }, actor('B', '20:00')] })).faltan[0].campo, 'participantes');
  assert.equal(evaluar(base({ actores: [actor('A', '19:45'), actor('A', '20:00')] })).faltan[0].campo, 'participantes');
  assert.equal(evaluar(base(), { Z: 5 }).faltan[0].motivo, 'persona_desconocida', 'una demora de alguien que no es A ni B no cae en una identidad por defecto');
  const nada = evaluar(base({ reserva: null })); assert.equal(nada.faltan[0].campo, 'compromiso'); assert.equal(nada.compromisos.length, 0);
  const sinM = reserva(evaluar(base({ reserva: { R: { d: D, h: '20:30' }, T: { min: 15, fuente: 'dado' } } })));
  assert.equal(sinM.estado, 'parcial'); assert.equal(sinM.rotulo, 'sin_colchon'); assert.ok(sinM.faltan.some(f => f.campo === 'colchon'));
  assert.equal(sinM.limite, t('20:15')); assert.equal(sinM.margen_conjunto.min, 15); assert.equal(sinM.colchon, null);
  const sinW = encuentro(evaluar(base({ encuentro: { h: { d: D, h: '19:50' } } }))); assert.equal(sinW.estado, 'parcial'); assert.equal(sinW.rotulo, 'sin_tolerancia'); assert.equal(sinW.limite, t('19:50'));
  const ambigua = evaluar(base({ reserva: { R: { d: D, h: '20:30', ambigua: true }, T: { min: 15, fuente: 'dado' }, colchon: 10 } }));
  assert.equal(reserva(ambigua).estado, 'indeterminado'); assert.equal(reserva(ambigua).faltan[0].motivo, 'ambigua');
  const negativa = evaluar(base({ reserva: { R: { d: D, h: '20:30' }, T: -1, T_evidencia: 'verificada', colchon: 10 } })); assert.equal(reserva(negativa).estado, 'indeterminado');
});

caso('14 mismo caso tras intercambiar A y B y sus entradas: simetría numérica y referencias a la persona correcta', () => {
  const orig = base(), swap = congelar({ ...base(), actores: [actor('B', '19:45'), actor('A', '20:00')] }); // B ahora es el temprano
  const r1 = reserva(evaluar(orig, { A: 15 })), r2 = reserva(evaluar(swap, { B: 15 }));
  assert.deepEqual(r1.margen_conjunto, r2.margen_conjunto); assert.equal(r1.estado, r2.estado);
  assert.deepEqual(r1.por_actor.A.margen, r2.por_actor.B.margen); assert.deepEqual(r1.por_actor.B.margen, r2.por_actor.A.margen);
  assert.equal(r1.por_actor.A.nombre, 'Teo'); assert.equal(r2.por_actor.A.nombre, 'Teo'); assert.equal(r2.por_actor.B.nombre, 'Mia');
  assert.equal(r2.por_actor.A.llegada.lo, t('20:00'), 'A conserva SU hora aunque cambie el orden');
  const o2 = base({ actores: [actor('B', '20:00'), actor('A', '19:45')] }); // solo el orden
  assert.deepEqual(reserva(evaluar(o2, { B: 15 })).por_actor, reserva(evaluar(orig, { B: 15 })).por_actor);
});

caso('15 repetir, cancelar y recargar: lógica pura sin efectos (la parte de interfaz y offline va en el .py)', () => {
  const ctx = base(), f0 = firma(ctx);
  const a = evaluar(ctx, { B: 15 }); evaluar(ctx, { B: 5 }); evaluar(ctx, {}); const c = evaluar(ctx, { B: 15 });
  assert.deepEqual(a, c); assert.equal(firma(ctx), f0);
});

caso('16 reunión directa en el restaurante sin los dos tramos directos: sin verificar, sin prometer minutos ganados', () => {
  const con = (a, b) => base({ actores: [actor('A', '19:45', { listo: { d: D, h: '19:30' }, directo: a }), actor('B', '20:00', { listo: { d: D, h: '19:40' }, directo: b })] });
  const sinB = alternativaDirecta(con({ min: 20, evidencia: 'verificada' }, undefined));
  assert.equal(sinB.verificada, false); assert.equal(sinB.minutos_ganados, null); assert.equal(sinB.aplicable, false); assert.equal(sinB.es_propuesta, true);
  const recta = alternativaDirecta(con({ min: 20, evidencia: 'verificada' }, { min: 15, evidencia: 'recta' }));
  assert.equal(recta.verificada, false); assert.equal(recta.minutos_ganados, null);
  const ok = alternativaDirecta(con({ min: 20, evidencia: 'verificada' }, { min: 15, evidencia: 'verificada' }));
  assert.equal(ok.verificada, true); assert.equal(ok.margen, t('20:20') - t('19:55')); // límite R−M=20:20; B llega 19:55, A 19:50
  assert.equal(ok.minutos_ganados, ok.margen - 5);
  assert.equal(evaluar(con({ min: 20, evidencia: 'verificada' }, undefined)).alternativa.minutos_ganados, null);
  const sinLimite = alternativaDirecta(con({ min: 20, evidencia: 'verificada' }, { min: 15, evidencia: 'verificada' }), { B: 10 }); assert.equal(sinLimite.margen, ok.margen - 10);
});

setIdioma('es');
// ---- ajustes del integrador: fuente del traslado, supuestos por omisión, supuesto sobre la otra persona, efecto y no permiso ----
// Ancla: encuentro con la otra persona (A = yo). Tolerancia/anticipación de omisión salvo que se digan.
const yo = (h, tramo, extra = {}) => ({ id: 'A', nombre: 'Teo', modo: 'continuo', listo: { d: D, h }, tramo, ...extra });
const otra = (h = '20:30', extra = {}) => ({ id: 'B', nombre: 'Mia', modo: 'continuo', llegada: { d: D, h }, fuente: 'plan', supuesto: { fuente: 'plan' }, ...extra });
const ancla = (extra = {}) => ({ id: 'x', h: { d: D, h: '20:30' }, nombre: 'la cena', tipo: 'reserva_comida', tolerancia: 10, tolerancia_fuente: 'omision', anticipacion: 0, ...extra });
const ctxA = (listo, tramo, enc = {}, otroA = otra()) => congelar({ ciudad: 'Roma', actores: [yo(listo, tramo), otroA], encuentro: ancla(enc), reserva: null });
const T17 = { min: 17, fuente: 'dado', modo: 'walking' };
const V = (ctx, dem = {}, opts = {}) => veredicto(evaluar(ctx, dem, opts), ctx, { demoras: dem });
const todo = v => v.lineas.map(l => l.texto).join(' | ');

caso('S1 tabla de supuestos por omisión: única, congelada y con los valores acordados', () => {
  assert.ok(Object.isFrozen(SUPUESTOS) && Object.values(SUPUESTOS).every(Object.isFrozen));
  assert.deepEqual({ ...SUPUESTOS.ancla_dura }, { tolerancia: 0, anticipacion: 15 });
  assert.deepEqual({ ...SUPUESTOS.reserva_comida }, { tolerancia: 10, anticipacion: 0 });
  assert.deepEqual({ ...SUPUESTOS.encuentro }, { tolerancia: 15, anticipacion: 0 });
  assert.throws(() => { 'use strict'; SUPUESTOS.encuentro.tolerancia = 1; });
});
caso('S2 tipo de ancla a partir de campos existentes; lo incierto es lo más estricto y se marca; un dato real manda', () => {
  assert.equal(tipoDeAncla({ boleto_obligatorio: true, txt: 'Galería' }).tipo, 'ancla_dura');
  assert.equal(tipoDeAncla({ txt: 'Vuelo a casa' }).tipo, 'ancla_dura'); assert.equal(tipoDeAncla({ txt: 'Tren a Florencia' }).tipo, 'ancla_dura');
  assert.equal(tipoDeAncla({ txt: 'Cena', estado: 'reservado' }, { esSlot: true, esComida: true }).tipo, 'reserva_comida');
  assert.equal(tipoDeAncla({ txt: 'Cena', reservado: 'sí' }, { esComida: true }).tipo, 'reserva_comida');
  const inc = tipoDeAncla({ txt: 'Visita', reservado: 'sí' }); assert.equal(inc.tipo, 'ancla_dura'); assert.equal(inc.incierto, true);
  assert.equal(tipoDeAncla({ txt: 'Café en Navona' }).tipo, 'encuentro'); assert.equal(tipoDeAncla({ txt: 'Café' }).tolerancia, 15);
  const dato = tipoDeAncla({ txt: 'Café', tolerancia_min: 5 }); assert.equal(dato.tolerancia, 5); assert.equal(dato.tolerancia_fuente, 'dato');
  assert.equal(tipoDeAncla({ txt: 'Café' }).tolerancia_fuente, 'omision');
});
caso('E1 fuente «estimado»: intervalo ensanchado, nunca «cabe» a secas, con la fuente en el mismo texto (Venecia con más cautela)', () => {
  const ctx = ctxA('19:55', { min: 10, fuente: 'estimado', km: 0.8, modo: 'walking' });
  const c = evaluar(ctx).compromisos[0], y = c.por_actor.A.llegada;
  assert.equal(c.estado, 'estimado'); assert.equal(y.lo, 19 * 60 + 55 + 8 + D * 1440); assert.equal(y.hi, D * 1440 + 19 * 60 + 55 + Math.ceil(10 * ENSANCHE_ESTIMADO.factor_max + ENSANCHE_ESTIMADO.extra_min));
  assert.ok(y.hi > y.lo);
  const v = V(ctx); assert.equal(v.est, 'D'); assert.match(todo(v), /según un estimado en línea recta/); assert.match(todo(v), /Hora estimada poco confiable \(unos 800 m en línea recta\)/); assert.match(todo(v), /Llegarías entre las 20:03 y las 20:13/);
  const ven = evaluar(congelar({ ...ctx, ciudad: 'Venecia' })).compromisos[0].por_actor.A.llegada; assert.ok(ven.hi > y.hi, 'Venecia ensancha más');
  assert.match(todo(V(congelar({ ...ctx, ciudad: 'Venecia' }))), /puentes y canales/); assert.doesNotMatch(todo(V(ctx)), /puentes y canales/);
  assert.equal(evaluar(ctx).hora_exacta, false);
});
caso('E2 fuente «desconocido» (sin punto en el mapa): no hay hora', () => {
  const ctx = ctxA('19:55', { fuente: 'desconocido' }); const v = V(ctx), r = evaluar(ctx);
  assert.equal(r.compromisos[0].estado, 'indeterminado'); assert.equal(v.est, 'DD'); assert.match(todo(v), /No puedo calcularlo: falta el punto en el mapa/); assert.doesNotMatch(todo(v), /\d{2}:\d{2}.*llegas/);
  assert.equal(r.hora_exacta, false);
});
caso('A estado A: llega bien; sin mencionar supuestos; no mueve el encuentro; sin botones de aviso', () => {
  const v = V(ctxA('19:45', T17));
  assert.equal(v.est, 'A'); assert.match(todo(v), /Llegas bien a «la cena» \(20:30\)/); assert.match(todo(v), /Saliendo a las 19:45 llegas con 28 min de margen \(17 min a pie\)/);
  assert.match(todo(v), /No mueve tu encuentro con Mia/); assert.equal(v.puente, null); assert.equal(v.tolerancia, null);
  assert.doesNotMatch(todo(v), /aguanta|Supuesto|supuesto de que la reserva/); assert.match(todo(v), /Suponiendo que Mia llega a las 20:30, según el plan/);
});
caso('B estado B: justo dentro de la tolerancia; dice el supuesto, ofrece avisar, sin escribir lo que haría la otra persona', () => {
  const v = V(ctxA('20:15', T17)); // sale 20:15, llega 20:32: +2 sobre 20:30 con tolerancia 10
  assert.equal(v.est, 'B'); assert.match(todo(v), /Llegas justo a «la cena» \(20:30\)/); assert.match(todo(v), /Saliendo a las 20:15 llegas a las 20:32 \(\+2 min\)/);
  assert.match(todo(v), /Con el supuesto de que la reserva aguanta 10 min/); assert.match(todo(v), /Llegas, pero 2 min después de la hora que acordaron/);
  assert.equal(v.puente.sugerido, 5); assert.deepEqual(v.tolerancia.opciones, [0, 5, 10, 15, 20]); assert.doesNotMatch(todo(v), /esperar|esperaría|waits/i);
  assert.doesNotMatch(todo(v), /permiso|decisión|decides|permission/i);
});
caso('C estado C: rompe un ancla dura (tolerancia 0, 15 min antes) con botón de aviso mínimo que cubre', () => {
  const ctx = ctxA('14:50', { min: 5, fuente: 'dado' }, { h: { d: D, h: '15:00' }, nombre: 'el vuelo', tipo: 'ancla_dura', tolerancia: 0, anticipacion: 15 }, otra('15:00'));
  const v = V(ctx, { A: 20 }); // sale 15:10, llega 15:15: tarde 15 min vs 15:00
  assert.equal(v.est, 'C'); assert.match(todo(v), /No alcanzas «el vuelo» \(15:00\)/); assert.match(todo(v), /Si te quedas 20 min más, llegas a las 15:15/); assert.match(todo(v), /Hay que estar 15 min antes \(14:45\)/);
  assert.match(todo(v), /Ancla fija: sin tolerancia/); assert.match(todo(v), /Mueve el encuentro: conviene avisarle/); assert.equal(v.puente.retraso, 15); assert.equal(v.puente.sugerido, 15);
  const v2 = V(ctxA('14:35', { min: 5, fuente: 'dado' }, { h: { d: D, h: '15:00' }, nombre: 'el vuelo', tipo: 'ancla_dura', tolerancia: 0, anticipacion: 15 }, otra('15:00')), { A: 20 }); // 14:55+5 = 15:00
  assert.equal(v2.est, 'C'); assert.equal(v2.puente.sugerido, 5, 'el menor que cubre el retraso');
  const v3 = V(ctxA('15:30', { min: 5, fuente: 'dado' }, { h: { d: D, h: '15:00' }, tipo: 'ancla_dura', tolerancia: 0, anticipacion: 15 }, otra('15:00'))); assert.equal(v3.puente.sugerido, null); assert.match(todo(v3), /No alcanzas/);
});
caso('S3 el viajero cambia la tolerancia en la simulación y el resultado la sigue (solo en memoria)', () => {
  const ctx = ctxA('20:15', T17), f0 = firma(ctx);
  assert.equal(V(ctx, {}, { tolerancia: 0 }).est, 'C'); assert.match(todo(V(ctx, {}, { tolerancia: 0 })), /\(cambio tuyo\)|\(your change\)/);
  assert.equal(V(ctx, {}, { tolerancia: 20 }).est, 'B'); assert.equal(firma(ctx), f0);
  const dato = V(ctxA('20:15', T17, { tolerancia: 1, tolerancia_fuente: 'dato' })); assert.equal(dato.est, 'C'); assert.match(todo(dato), /aguanta 1 min, según sus datos/);
});
caso('O1 la otra persona: supuesto siempre visible, ajuste +5/+10/+15 que recalcula, y su aviso real como punto de partida', () => {
  const ctx = ctxA('20:00', T17); // llega 20:17
  assert.equal(V(ctx).est, 'A');
  const adj = V(ctx, { B: 15 }); assert.match(todo(adj), /Suponiendo que Mia llega a las 20:45, según el plan y el \+15 que estás probando/);
  assert.equal(evaluar(ctx, { B: 15 }).compromisos[0].por_actor.B.llegada.lo, t('20:45'));
  const conAviso = ctxA('20:00', T17, {}, otra('20:40', { fuente: 'aviso', supuesto: { fuente: 'aviso', min: 10 } }));
  assert.match(todo(V(conAviso)), /llega a las 20:40, según su aviso de \+10/);
  assert.match(todo(V(ctxA('19:00', { fuente: 'desconocido' }))), /Suponiendo que Mia llega a las 20:30/);
  assert.match(todo(V(ctxA('19:00', { min: 10, fuente: 'estimado', km: 1 }))), /Suponiendo que Mia llega/);
});
caso('F1 sin permiso ni árbitro en ningún texto de ningún estado, en los dos idiomas', () => {
  const ctxs = [ctxA('19:45', T17), ctxA('20:15', T17), ctxA('20:40', T17), ctxA('19:55', { min: 10, fuente: 'estimado', km: 1 }), ctxA('19:55', { fuente: 'desconocido' })];
  for (const idi of ['es', 'en']) { setIdioma(idi); for (const c of ctxs) assert.doesNotMatch(todo(V(c)), /permiso|decisión solo|árbitro|permission|your call alone|referee/i); }
  setIdioma('es');
});
caso('M1 el adaptador del plan real: ancla = siguiente actividad de los dos; traslado por UN adaptador; solo mis actividades; sin ancla lo dice', () => {
  const PLAN = [
    { id: 'a', d: 6, h: '13:00', quien: 'lau', txt: 'Villa Farnesina', dur_min: 90, lat: 41.8935, lng: 12.4673 },
    { id: 'b', d: 6, h: '13:00', quien: 'osv', txt: 'Centrale Montemartini', dur_min: 90, lat: 41.8676, lng: 12.4778 },
    { id: 'c', d: 6, h: '16:30', quien: 'ambos', txt: 'Café en Navona', lat: 41.8992, lng: 12.4731 },
  ];
  const llamadas = []; const traslado = (a, b, ciu) => { llamadas.push([a, b, ciu]); return { min: 30, fuente: 'estimado', km: 3.1, modo: 'walking' }; };
  const base_ = { plan: PLAN, yo: 'osv', otro: 'lau', nombre: x => (x === 'osv' ? 'Teo' : 'Mia'), coords: x => (x.lat ? [x.lat, x.lng] : null), traslado, ciudad: 'Roma', rutaUrl: (a, b) => `https://ruta/${a}/${b}` };
  const ctx = contextoDesdePlan({ ...base_, p: PLAN[1] });
  assert.equal(llamadas.length, 1); assert.equal(ctx.encuentro.id, 'c'); assert.equal(ctx.encuentro.tipo, 'encuentro'); assert.equal(ctx.encuentro.tolerancia, 15); assert.equal(ctx.encuentro.tolerancia_fuente, 'omision');
  assert.equal(ctx.actores[0].tramo.fuente, 'estimado'); assert.equal(ctx.actores[1].supuesto.fuente, 'plan'); assert.ok(ctx.ruta_url);
  const r = evaluar(ctx); assert.equal(r.compromisos[0].estado, 'estimado'); assert.equal(V(ctx).est, 'D');
  assert.equal(contextoDesdePlan({ ...base_, p: PLAN[0] }), null, 'la actividad del otro no tiene cajón');
  assert.equal(contextoDesdePlan({ ...base_, p: PLAN[2] }), null, 'una actividad de los dos tampoco');
  const sinPunto = contextoDesdePlan({ ...base_, p: { ...PLAN[1], lat: undefined, lng: undefined } }); assert.equal(V(sinPunto).est, 'DD');
  const sinDur = contextoDesdePlan({ ...base_, p: { ...PLAN[1], dur_min: undefined } }); assert.ok(evaluar(sinDur).faltan.some(f => f.campo === 'listo:osv'), 'sin duración no se inventa una');
  const sinAncla = contextoDesdePlan({ ...base_, plan: PLAN.slice(0, 2), p: PLAN[1] }); assert.equal(sinAncla.encuentro, null); assert.equal(V(sinAncla).est, 'sin_ancla');
  const aviso = contextoDesdePlan({ ...base_, plan: [PLAN[0], PLAN[1], { ...PLAN[2], llega_quien: 'lau', llega_h: '16:40' }], p: PLAN[1] }); assert.equal(aviso.actores[1].supuesto.fuente, 'aviso'); assert.equal(aviso.actores[1].supuesto.min, 10);
  const salirAhora = contextoDesdePlan({ ...base_, p: PLAN[1], ahora: 13 * 60 + 30 }); assert.equal(salirAhora.ahora, instante({ d: 6, h: '13:30' }));
  assert.equal(firma(salirAhora), firma({ ...salirAhora, ahora: 1 }), 'la hora de ahora no cuenta como cambio del compromiso');
  const comida = contextoDesdePlan({ ...base_, plan: [PLAN[1], { id: 's-1', h: '16:30', quien: 'ambos', txt: 'Cena', estado: 'reservado', lat: 41.9, lng: 12.47, lugar_id: 'z' }], p: PLAN[1], esSlot: x => String(x.id).startsWith('s-'), esComida: () => true });
  assert.equal(comida.encuentro.tipo, 'reserva_comida'); assert.equal(comida.encuentro.tolerancia, 10);
});
caso('N1 «Salir ahora» adelanta la salida solo si la actividad sigue en curso', () => {
  const ctx = congelar({ ...ctxA('19:55', T17), ahora: t('19:40') });
  assert.equal(evaluar(ctx, {}, { salirAhora: 'A' }).compromisos[0].por_actor.A.sale, t('19:40'));
  assert.equal(evaluar(ctx).compromisos[0].por_actor.A.sale, t('19:55'));
  const pasada = congelar({ ...ctxA('19:55', T17), ahora: t('20:05') }); assert.equal(evaluar(pasada, {}, { salirAhora: 'A' }).compromisos[0].por_actor.A.sale, t('19:55'));
});
caso('textos de la simulación con una reserva con colchón (detalle antiguo): dos idiomas y sin hora exacta con la recta', () => {
  const ctx = base();
  const L = r => textoMargen(r).map(l => l.texto).join(' | ');
  setIdioma('es'); const es = L(evaluar(ctx, { B: 15 })); setIdioma('en'); const en = L(evaluar(ctx, { B: 15 })); setIdioma('es');
  assert.match(es, /Reserva/); assert.match(es, /colchón/); assert.match(en, /Booking/); assert.match(en, /buffer/); assert.notEqual(es, en);
  const justo = L(evaluar(ctx, { A: 20 })); assert.match(justo, /justo en el límite/);
  const inter = L(evaluar(base({ actores: [actor('A', '19:45'), actor('B', { min: { d: D, h: '20:00' }, max: { d: D, h: '20:12' } })] }))); assert.match(inter, /-7/); assert.match(inter, /\+5/);
  const previo = L(evaluar(base({ actores: [actor('A', '19:45'), actor('B', '20:12')] }), { A: 5 })); assert.match(previo, /Ya había 7 min/);
  const parcial = L(evaluar(base({ reserva: { R: { d: D, h: '20:30' }, T: { min: 15, fuente: 'dado' } } }))); assert.match(parcial, /sin colchón definido/);
  const faltaP = L(evaluar(base({ actores: [actor('A', '19:45')] }))); assert.match(faltaP, /dos personas/);
});

console.log(`ok ${n} comprobaciones`);
