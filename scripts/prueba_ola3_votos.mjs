// Ola 3 · paquete «votos y entradas»: reglas puras de web/reglas.js. Correr: node scripts/prueba_ola3_votos.mjs
import assert from 'node:assert/strict';
import * as R from '../web/reglas.js';
R.configurarFechas({ inicio: '2032-05-03', fin: '2032-05-18' });
let n = 0; const ok = (nom, f) => { f(); n++; };
const ac = (o, l, ids = ['veto', 'elige', 'empate']) => ids.map(id => ({ id, osv: o, lau: l }));

ok('esAncla: la marcada manda; sin ninguna marcada ese día, la cena', () => {
  const sl = [{ id: 'a', d: 3, momento: 'desayuno', ancla: false }, { id: 'b', d: 3, momento: 'comida', ancla: false }, { id: 'c', d: 3, momento: 'cena', ancla: false }];
  assert.deepEqual(sl.map(s => R.esAncla(s, sl)), [false, false, true]);
  const marcada = [...sl.slice(0, 1), { ...sl[1], ancla: true }, sl[2]];
  assert.deepEqual(marcada.map(s => R.esAncla(s, marcada)), [false, true, false], 'con una marcada a mano la cena ya no se propone');
  assert.equal(R.esAncla({ id: 'x', d: 4, momento: 'cena' }, sl), true, 'otro día sin marcar: su cena');
  assert.equal(R.esAncla({ id: 'x', d: 4, momento: 'aperitivo' }, sl), false);
  assert.equal(R.esAncla(null, sl), false);
});
ok('faltanReglasDeVoto dice quién no aceptó', () => {
  assert.deepEqual(R.faltanReglasDeVoto([]), ['osv', 'lau']);
  assert.deepEqual(R.faltanReglasDeVoto(ac(true, false)), ['lau']);
  assert.deepEqual(R.faltanReglasDeVoto(ac(true, true)), []);
  assert.deepEqual(R.faltanReglasDeVoto(ac(true, true, ['veto', 'elige'])), ['osv', 'lau'], 'falta un acuerdo de los tres');
  assert.equal(R.reglasVotoAceptadas(ac(true, true)), true);
});
ok('motivoResultado: coincidencia, alternancia, veto', () => {
  const s = { id: 's', d: 3 }, cands = ['a', 'b'].map(l => ({ slot_id: 's', lugar_id: l }));
  const v = (rol, lugar_id, valor) => ({ slot_id: 's', lugar_id, rol, valor });
  const vv = [v('osv', 'a', 'si'), v('lau', 'a', 'si'), v('lau', 'b', 'veto')];
  const r = R.resultado(s, cands, vv, 'osv');
  assert.equal(R.motivoResultado(r, s, cands, vv).motivo, 'coincidencia');
  assert.deepEqual(R.motivoResultado(r, s, cands, vv).vetados, [{ lugar_id: 'b', rol: 'lau' }]);
  const vv2 = [v('osv', 'a', 'si'), v('lau', 'b', 'si')];
  // R9 (S03.1, T20): un ♥ distinto cada uno NO es empate: es «sin coincidencia» (sin decisión). La alternancia es solo entre coincidencias múltiples.
  assert.equal(R.motivoResultado(R.resultado(s, cands, vv2, 'lau'), s, cands, vv2).motivo, 'sin_coincidencia');
  const vv2b = [v('osv', 'a', 'si'), v('lau', 'a', 'si'), v('osv', 'b', 'si'), v('lau', 'b', 'si')];
  assert.equal(R.motivoResultado(R.resultado(s, cands, vv2b, 'lau'), s, cands, vv2b).motivo, 'alternancia');
  const vv3 = [v('osv', 'a', 'veto'), v('lau', 'b', 'veto')];
  assert.equal(R.motivoResultado(R.resultado(s, cands, vv3, 'lau'), s, cands, vv3).motivo, 'veto_total');
});
ok('H3 · salida tras los dos envíos: uno pone, el otro acepta; el ✕ manda; nada en coincidencia, empate ni ancla', () => {
  const s = { id: 's', d: 3, momento: 'cena' }, v = (rol, lugar_id, valor) => ({ slot_id: 's', lugar_id, rol, valor });
  const cands = [['a', 'osv'], ['b', 'lau'], ['c', 'osv']].map(([l, p]) => ({ slot_id: 's', lugar_id: l, propuesta_por: p }));
  const ninguna = [v('osv', 'a', 'si'), v('osv', 'b', 'veto'), v('lau', 'b', 'si'), v('lau', 'a', 'veto')];
  assert.deepEqual(R.aceptablesTrasVoto(s, cands, ninguna, 'lau'), ['c'], 'lo que Ana propuso y nadie votó lo acepta Beto');
  assert.deepEqual(R.aceptablesTrasVoto(s, cands, ninguna, 'osv'), [], 'nadie acepta lo propio');
  assert.deepEqual(R.aceptablesTrasVoto(s, cands.slice(0, 2), ninguna, 'lau'), [], 'todo descartado: nada que aceptar');
  const esperando = [v('osv', 'a', 'si'), v('lau', 'b', 'veto')];
  assert.deepEqual(R.aceptablesTrasVoto(s, cands, esperando, 'lau'), ['a', 'c'], 'el ♥ de Ana y lo que propuso');
  assert.deepEqual(R.aceptablesTrasVoto(s, cands, [v('osv', 'a', 'si'), v('lau', 'a', 'veto')], 'lau'), ['c'], 'un ✕ nunca se acepta');
  assert.deepEqual(R.aceptablesTrasVoto(s, cands, [v('osv', 'a', 'si'), v('lau', 'a', 'si')], 'lau'), [], 'coincidencia: se decide, no se acepta');
  // R9 (S03.1): un ♥ distinto cada uno ya no es «empate» sino «sin decisión»: se sale como en cualquier ronda sin lugar, aceptando lo que el otro puso.
  assert.deepEqual(R.aceptablesTrasVoto(s, cands, [v('osv', 'a', 'si'), v('lau', 'b', 'si')], 'osv'), ['b'], 'sin coincidencia: osv puede aceptar lo que puso lau');
  assert.deepEqual(R.aceptablesTrasVoto(s, cands, [v('osv', 'a', 'si'), v('lau', 'a', 'si'), v('osv', 'b', 'si'), v('lau', 'b', 'si')], 'osv'), [], 'empate de verdad: decide el turno, no se acepta');
  // u_votos: la comida marcada como principal tiene la misma salida que la cena (antes elegir_slot la rechazaba; ahora el servidor la acepta igual).
  assert.deepEqual(R.aceptablesTrasVoto({ ...s, ancla: true }, cands, esperando, 'lau'), ['a', 'c'], 'comida marcada: la misma salida que la cena');
  R.setIdioma('es');
  assert.equal(R.letreroSalida(s, cands, ninguna, 'lau'), 'puedes aceptar un lugar que propuso ' + R.nombre('osv'));
  assert.match(R.letreroSalida(s, cands, ninguna, 'osv'), /^falta que .+ acepte$/);
  assert.equal(R.letreroSalida(s, cands.slice(0, 2), ninguna, 'osv'), 'sugieran otro lugar');
  assert.match(R.letreroSalida({ ...s, ancla: true }, cands, ninguna, 'osv'), /^falta que .+ acepte$/, 'u_votos: en la comida marcada ya no se manda a Día');
  assert.equal(R.letreroSalida(s, cands, [v('osv', 'a', 'si'), v('lau', 'a', 'si')], 'osv'), null);
  R.setIdioma('en');
});
ok('rechazos del servidor: código estable, texto en el idioma', () => {
  const casos = { 'Envía tu voto de esta ronda antes de decidir': 'enviar_primero', 'Faltan las reglas aceptadas por los dos': 'reglas_sin_aceptar', 'Ese lugar tiene un veto': 'lugar_vetado', 'Faltan los dos votos enviados': 'faltan_votos', 'Ese voto es de una ronda cerrada': 'ronda_cerrada', 'Vota al menos una opción antes de enviar': 'sin_voto_para_enviar', 'Este empate lo decide el otro': 'turno_del_otro', 'Tu voto de este lugar ya se envió': 'voto_ya_enviado', 'La votación de este slot está cerrada': 'votacion_cerrada', 'Este slot ya está decidido: hay que reabrirlo entre los dos': 'ya_decidido', 'Solo puedes votar por ti': 'solo_tu_voto' };
  for (const [m, k] of Object.entries(casos)) assert.equal(R.codigoRechazo(m), k, m);
  assert.equal(R.codigoRechazo('cualquier cosa', '40001'), 'acuerdo_cambio');
  assert.equal(R.codigoRechazo('algo nuevo'), null);
  R.setIdioma('en');
  for (const m of Object.keys(casos)) { const t = R.textoRechazoConocido(m); assert.notEqual(t, m); assert.ok(!/[áéíóúñ¿¡]/.test(t), 'inglés sin acentos: ' + t); }
  assert.equal(R.textoRechazoConocido('Algo raro pasó en el servidor'), 'The server did not accept the change.');
  R.setIdioma('es');
  assert.equal(R.textoRechazoConocido('Ese lugar tiene un veto'), 'Ese lugar tiene una ✕: quedó descartado.');
  assert.equal(R.textoRechazoConocido('Algo raro pasó en el servidor'), 'Algo raro pasó en el servidor');
  R.setIdioma('en');
});
ok('pendientes: la cena sin marcar cuenta como comida por decidir; desayuno y comida no', () => {
  R.setIdioma('es');
  const E = { plan: [], hoteles: [], traslados: [], pagos: [], tareas: [], lugares: [], candidatas: [], votos: [], acuerdos: [], perfil: [],
    slots: [{ id: 'a', d: 3, momento: 'desayuno', ancla: false, estado: 'abierto' }, { id: 'b', d: 3, momento: 'comida', ancla: false, estado: 'abierto' }, { id: 'c', d: 3, momento: 'cena', ancla: false, estado: 'abierto' }] };
  const hs = R.revisar(E, new Date('2032-04-01')).filter(h => h.regla === 'ancla_sin_decidir');
  assert.equal(hs.length, 1, 'solo la cena pide decisión');
  assert.equal(hs[0].evidencia.id, 'c');
});
ok('estadoDato: sin dato, registrado sin verificar, verificado', () => {
  assert.equal(R.estadoDato(null).tipo, 'sin_dato'); assert.equal(R.estadoDato('  ').tipo, 'sin_dato'); assert.equal(R.estadoDato(false).tipo, 'sin_dato');
  assert.equal(R.estadoDato('09:00').tipo, 'sin_verificar'); assert.equal(R.estadoDato('09:00', {}).tipo, 'sin_verificar');
  assert.deepEqual(R.estadoDato('09:00', { fecha: '2026-12-01', fuente: 'https://a.it' }), { tipo: 'verificado', fecha: '2026-12-01', fuente: 'https://a.it' });
  assert.equal(R.estadoDato('09:00', { fecha: '2026-12-01' }).tipo, 'verificado');
});
ok('actividadDeTarea: una sola actividad o nada', () => {
  const plan = [{ txt: 'Bienal de Venecia' }, { txt: 'Cena en Rialto' }, { txt: 'Museo Correr' }, { txt: 'Museo Accademia' }];
  assert.equal(R.actividadDeTarea({ txt: 'Comprar boletos Bienal' }, plan).txt, 'Bienal de Venecia');
  assert.equal(R.actividadDeTarea({ txt: 'Reservar Cena en Rialto' }, plan).txt, 'Cena en Rialto');
  assert.equal(R.actividadDeTarea({ txt: 'Visitar un museo' }, plan), null, 'palabra genérica: no se afirma');
  assert.equal(R.actividadDeTarea({ txt: 'Revisar pasaportes' }, plan), null);
  assert.equal(R.actividadDeTarea({ txt: 'bienal' }, [{ txt: 'Bienal Arte' }, { txt: 'Bienal Arquitectura' }]), null, 'dos candidatas: ambiguo');
  assert.equal(R.fechaIsoDia(5), '2032-05-05');
});
ok('costoRealDePlan: suma de pagos ligados, sin columna nueva', () => {
  const pagos = [{ plan_id: 'p', monto: 20, moneda: 'EUR', monto_eur: 20 }, { plan_id: 'p', monto: 5.5, moneda: 'EUR' }, { plan_id: 'q', monto: 99, moneda: 'EUR' }, { plan_id: 'p', monto: 3, moneda: 'EUR', borrado: 'x' }, { plan_id: 'p', monto: 10, moneda: 'USD' }];
  assert.deepEqual(R.costoRealDePlan('p', pagos, null), { n: 3, eur: 25.5, sinConvertir: 1 });
  assert.deepEqual(R.costoRealDePlan('z', pagos, null), { n: 0, eur: 0, sinConvertir: 0 });
  assert.deepEqual(R.costoRealDePlan(undefined, pagos, null), { n: 0, eur: 0, sinConvertir: 0 });
});
console.log('ok', n, 'grupos de comprobaciones');
