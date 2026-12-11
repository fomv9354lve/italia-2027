// Road to 9.0 · s_vuelta4a (lógica): D-N4 (la reserva con hora entra al simulador) y D-N5 (tarea de redacción libre: «posible repetido» con «Unir» solo si es inequívoco).
// Correr: nice -n 15 node scripts/prueba_p9_vuelta4a.mjs
import { chk, fin } from './r9/chk.mjs';
import { F01, F03 } from './r9/fixtures.mjs';
import { revisar, vincularTareas, contarFalta, configurarFechas, NOMBRES, setIdioma } from '../web/reglas.js';
import { contextoDesdePlan, evaluar } from '../web/motor/margen.js';
import * as UI from '../web/margen_ui.js';
configurarFechas({ inicio: '2032-05-03', fin: '2032-05-18' }); Object.assign(NOMBRES, { osv: 'Teo', lau: 'Mia' }); setIdioma('es');

// ---- D-N4 ----
{
  const plan = [
    { id: 'p', d: 6, h: '15:00', quien: 'osv', txt: 'Paseo', dur_min: 60, lat: 41.9, lng: 12.48 },
    { id: 'sig', d: 6, h: '17:00', quien: 'ambos', txt: 'Aperitivo', lugar_id: 'l1', dur_min: 60, lat: 41.905, lng: 12.49 },
  ];
  const base = { p: plan[0], plan, yo: 'osv', otro: 'lau', nombre: x => (x === 'osv' ? 'Teo' : 'Mia'), coords: x => (x.lat ? [x.lat, x.lng] : null), traslado: () => ({ min: 17, fuente: 'estimado', km: 1, modo: 'walking' }), ciudad: 'Roma' };
  const sin = contextoDesdePlan(base);
  chk('D-N4', 'sin reserva con hora distinta, ctx.reserva sigue en null (nada inventado)', sin.reserva === null, JSON.stringify(sin.reserva));
  const mismaHora = contextoDesdePlan({ ...base, reservaDe: () => ({ h: '17:00', nombre: 'Lugar Uno' }) });
  chk('D-N4', 'una reserva a la misma hora del encuentro no crea un segundo compromiso', mismaHora.reserva === null, JSON.stringify(mismaHora.reserva));
  const con = contextoDesdePlan({ ...base, reservaDe: (x, d) => (x.id === 'sig' && d === 6 ? { h: '17:30', nombre: 'Lugar Uno' } : null) });
  chk('D-N4', 'con la reserva de la actividad a otra hora, ctx.reserva trae su hora, su nombre y el mismo tramo', con.reserva?.R?.h === '17:30' && con.reserva.R.d === 6 && con.reserva.nombre === 'Lugar Uno' && con.reserva.T?.min === 17, JSON.stringify(con.reserva));
  chk('D-N4', 'el colchón no se inventa (queda sin colchón y el resultado lo dice)', !!con.reserva && !('colchon' in con.reserva), JSON.stringify(con.reserva));
  const r = evaluar(con, {}), v = UI.veredicto(r, con, { demoras: {} }), t = v.lineas.map(l => l.texto).join(' | ');
  chk('D-N4', 'el simulador muestra los dos compromisos: encuentro y reserva con su hora', r.compromisos.some(c => c.id === 'encuentro') && r.compromisos.some(c => c.id === 'reserva') && /Reserva.*17:30/.test(t), t);
}

// ---- D-N5 ----
{
  const f1 = F01(), f3 = F03();
  const E = { lugares: [], slots: [], candidatas: [], votos: [], hoteles: [], traslados: [], pagos: [], tareas: [], plan: f3.plan, acuerdos: [], ciudades: f1.ciudades };
  const H = revisar(E, new Date('2026-12-10T12:00:00Z')), v = ts => vincularTareas(H, ts.map((txt, i) => ({ id: 't' + i, txt, hecho: false })), { plan: E.plan });
  const trasl = H.find(h => h.regla === 'traslado_falta' && h.de === 'Roma');
  let r = v(['Sacar boleto del tren a Napoles']);
  chk('D-N5', '«Sacar boleto del tren a Napoles» (solo el destino, un solo tramo) sale como posible repetido con la fecha para unir, no se fusiona', r.unidos.length === 0 && r.posibles.length === 1 && r.posibles[0].h === trasl && r.posibles[0].unir === '2032-05-07', JSON.stringify({ u: r.unidos.length, p: r.posibles.map(x => x.unir) }));
  r = v(['Sacar boleto del tren Roma–Nápoles']);
  chk('D-N5', 'con el par de ciudades de un solo tramo («Roma–Nápoles») sigue uniéndose', r.unidos.length === 1 && r.unidos[0].h === trasl, JSON.stringify({ u: r.unidos.length, p: r.posibles.length }));
  r = v(['Sacar boleto del tren a Napoles', 'Comprar boleto de tren a Nápoles']);
  chk('D-N5', 'si dos tareas apuntan al mismo tramo no es inequívoco: no se ofrece nada (queda como estaba)', r.unidos.length === 0 && r.posibles.length === 0, JSON.stringify({ u: r.unidos.length, p: r.posibles.length }));
  r = v(['Cena a Napoles el lunes']);
  chk('D-N5', 'sin palabra de boleto o tren no hay pista (una cena «a Napoles» no es el traslado)', r.unidos.length === 0 && r.posibles.length === 0, JSON.stringify(r.posibles.length));
  r = v(['Sacar boleto del tren a Florencia']);
  chk('D-N5', 'el destino Florencia tiene un solo tramo con boleto pendiente (Nápoles a Florencia): se ofrece', r.posibles.length === 1 && r.posibles[0].h.a === 'Florencia', JSON.stringify(r.posibles.map(x => x.h.a)));
  r = v(['Sacar boleto del tren a Padua']);
  chk('D-N5', 'una ciudad sin tramo pendiente no se ofrece', r.unidos.length === 0 && r.posibles.length === 0, '');
  // el conteo: la tarea que se ofrece sigue contando aparte hasta que se une (nada se funde en silencio)
  const t1 = [{ id: 'a', txt: 'Sacar boleto del tren a Napoles', hecho: false }];
  const antes = contarFalta(H, t1, { plan: E.plan });
  chk('D-N5', 'mientras no se une, la tarea cuenta aparte y se avisa «1 posible repetido»', antes.unidas === 0 && antes.posibles === 1 && antes.total === antes.itinerario + 1, JSON.stringify(antes));
  // Unir = poner la fecha del pendiente en la tarea: desde ahí es inequívoca y cuenta una sola vez
  const unida = contarFalta(H, [{ ...t1[0], fecha: '2032-05-07' }], { plan: E.plan });
  chk('D-N5', 'tras «Unir» (la tarea toma la fecha del pendiente) se cuenta una sola vez', unida.unidas === 1 && unida.total === unida.itinerario, JSON.stringify(unida));
}
fin();
