// v53 ronda 2 · PEND-06 (estancia tentativa / confirmada / pagada, derivada) y PEND-05 (recuento y punto de la prioridad). Ejercita las funciones, no el texto del código.
// Uso: nice -n 15 node scripts/prueba_v53r2_pend.mjs     (R9_WEB=/ruta/web para correrla contra otra copia, p. ej. la base v52b)
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { chk, seguro, fin } from './r9/chk.mjs';
import { F01 } from './r9/fixtures.mjs';
const AQUI = dirname(fileURLToPath(import.meta.url));
const WEB = process.env.R9_WEB || join(AQUI, '..', 'web');
const R = await import(join(WEB, 'reglas.js'));
const A = await import(join(AQUI, '..', 'supabase/functions/agente/logica.js'));
R.configurarFechas({ inicio: '2032-05-03', fin: '2032-05-18' }); Object.assign(R.NOMBRES, { osv: 'Teo', lau: 'Mia' }); R.setIdioma('es');
const HOY = new Date('2026-12-10T12:00:00Z');
const f01 = F01(), ciudades = f01.ciudades;
const ciudad3 = ciudades[3];
const E = (extra = {}) => ({ lugares: [], slots: [], candidatas: [], votos: [], hoteles: [], traslados: [], pagos: [], tareas: [], plan: [], acuerdos: [], ciudades, ...extra });
const hotel = (o = {}) => ({ id: 'h1', ciudad: ciudad3, nombre: 'Casa Prueba', desde: 3, hasta: 6, ...o });
const cob = e => R.coberturaViaje(e);
const rev = (e, regla) => R.revisar(e, HOY).filter(h => !regla || h.regla === regla);

seguro('PEND-06', 'sin número de confirmación = tentativa; con número = confirmada; con número y pago que cubre el costo = pagada; pagado sin número sigue tentativa (decisión del dueño, 16-dic-2026)', () => {
  const esperado = R.estadoHotel;
  if (typeof esperado !== 'function') return { ok: false, extra: 'no existe estadoHotel' };
  const pago = (o = {}) => ({ id: 'p1', monto: 300, moneda: 'EUR', monto_eur: 300, bruto: { hotel_id: 'h1' }, ...o });
  const r = [esperado(hotel(), []), esperado(hotel({ confirmacion: '  ' }), []), esperado(hotel({ confirmacion: 'AB123' }), []),
    esperado(hotel({ costo_eur: 300 }), [pago()]), esperado(hotel({ costo_eur: 300 }), [pago({ monto_eur: 100, monto: 100 })]),
    esperado(hotel({ costo_eur: 300 }), [pago({ bruto: { hotel_id: 'otro' } })]),
    esperado(hotel({ costo_eur: 300 }), [pago(), { id: 'r1', monto: 100, monto_eur: 100, moneda: 'EUR', bruto: { reembolsa: 'p1' } }]), esperado(hotel({ costo_eur: 300, confirmacion: 'AB123' }), [pago()])];
  return { ok: JSON.stringify(r) === JSON.stringify(['tentativa', 'tentativa', 'confirmada', 'tentativa', 'tentativa', 'tentativa', 'tentativa', 'pagada']), extra: JSON.stringify(r) };
});
seguro('PEND-06', 'noche con hotel tentativo: ya no es «falta hotel» (rojo) pero cuenta como tentativa, no confirmada', () => {
  const c = cob(E({ hoteles: [hotel()] }));
  const rojas = rev(E({ hoteles: [hotel()] }), 'noche_sin_hotel').filter(h => h.d >= 3 && h.d < 6);
  return { ok: rojas.length === 0 && c.nochesTentativas === 3 && c.nochesConfirmadas === 0 && c.nochesCubiertas === 3, extra: `rojas=${rojas.length} tent=${c.nochesTentativas} conf=${c.nochesConfirmadas} cub=${c.nochesCubiertas}` };
});
seguro('PEND-06', 'hotel tentativo produce un pendiente ÁMBAR propio con el hotel y su acción, también si está pagado; con número no', () => {
  const t = rev(E({ hoteles: [hotel()] }), 'hotel_sin_confirmar'), c = rev(E({ hoteles: [hotel({ confirmacion: 'X1' })] }), 'hotel_sin_confirmar');
  const p = rev(E({ hoteles: [hotel({ costo_eur: 200 })], pagos: [{ id: 'p1', monto: 200, monto_eur: 200, moneda: 'EUR', bruto: { hotel_id: 'h1' } }] }), 'hotel_sin_confirmar');
  const h = t[0];
  return { ok: t.length === 1 && h.sev === 'ambar' && h.accion === 'ver_hotel' && h.evidencia?.id === 'h1' && /Confirma la reserva de Casa Prueba: falta el número de confirmación/.test(h.txt) && c.length === 0 && p.length === 1,
    extra: JSON.stringify([t.length, h?.sev, h?.accion, h?.txt, c.length, p.length]) };
});
seguro('PEND-06', 'el pendiente tentativo entra en la misma lista y cuenta de «Falta» (contarFalta) y se agrupa con el hospedaje', () => {
  const H = rev(E({ hoteles: [hotel()] })), n0 = R.contarFalta(rev(E({ hoteles: [hotel({ confirmacion: 'X1' })] })), []).itinerario, n1 = R.contarFalta(H, []).itinerario;
  const g = R.grupoFalta(H.find(h => h.regla === 'hotel_sin_confirmar'), HOY);
  return { ok: n1 === n0 + 1 && g === R.PRIORIDAD_FALTA.hospedaje, extra: `n0=${n0} n1=${n1} g=${g}` };
});
seguro('PEND-06', 'un hotel tentativo no cierra la tarea «reservar hotel» como ya cubierta; uno confirmado sí', () => {
  const tarea = { id: 't1', txt: `Reservar hotel en ${ciudad3}`, hecho: false };
  const base = { ciudades, traslados: [], plan: [] };
  const cubrir = h => R.tareasYaCubiertas([], { ...base, hoteles: [h] }, [tarea]).length;
  const tent = cubrir(hotel({ desde: 3, hasta: 7 })), conf = cubrir(hotel({ desde: 3, hasta: 7, confirmacion: 'X1' }));
  const baseHoy = R.coberturaViaje({ ciudades, hoteles: [hotel()] }).bases[0];
  return { ok: tent === 0 && conf === 1 && baseHoy.tentativas > 0 && R.coberturaViaje({ ciudades, hoteles: [hotel()] }).basesCompletas === 0, extra: `tent=${tent} conf=${conf} bases=${JSON.stringify(baseHoy)}` };
});
seguro('PEND-06', 'la foto del asistente separa noches confirmadas y solo registradas, y el contexto lo dice', () => {
  const c = cob(E({ hoteles: [hotel(), hotel({ id: 'h2', desde: 6, hasta: 8, nombre: 'Otra', ciudad: ciudades[6], confirmacion: 'Z9' })] }));
  const foto = R.fotoViaje(E({ hoteles: [hotel(), hotel({ id: 'h2', desde: 6, hasta: 8, nombre: 'Otra', ciudad: ciudades[6], confirmacion: 'Z9' })] }), [], { cargadas: ['viaje', 'hoteles'], ciudadNoche: ciudades });
  const n = foto.dominios.noches;
  const arg = { plan: [], traslados: [], hoteles: [{ ...hotel(), borrado: null }], tareas: [], pagos: [], lugares: [], slots: [], viaje: { inicio: '2032-05-03', fin: '2032-05-18', ciudad_dia: ciudades, ciudad_noche: ciudades }, d: 3 };
  const txt = A.construirContexto({ ...arg, foto }), sinFoto = A.construirContexto(arg);
  return { ok: n.sin_confirmar === c.nochesTentativas && n.confirmadas === c.nochesConfirmadas && n.sin_confirmar >= 3 && /solo registradas, sin número de confirmación/.test(txt) && /Hoteles registrados sin número de confirmación \(1/.test(sinFoto), extra: JSON.stringify(n) };
});

seguro('PEND-05', 'la cuenta `itinerario` de contarFalta incluye avisos que no son del itinerario (pago sin repartir, mascota): por eso la pantalla los rotula «avisos» (la etiqueta se comprueba en prueba_datos_honestos.py y prueba_ola4_falta.py)', () => {
  // La cuenta `itinerario` cuenta TODO aviso rojo/ámbar que no es tarea; el rótulo de la pantalla debe llamarlo «avisos», no «del itinerario».
  const H = [{ regla: 'pago_sin_clasificar', sev: 'ambar' }, { regla: 'mascota', sev: 'ambar' }, { regla: 'noche_sin_hotel', sev: 'rojo', d: 5 }];
  const c = R.contarFalta(H, [{ id: 't', txt: 'x', hecho: false }]);
  return { ok: c.itinerario === 3 && c.total === 4, extra: JSON.stringify(c) };
});
seguro('PEND-05', 'el hospedaje va antes que las entradas en «Lo primero» y en la lista, aunque la entrada sea antes (decisión del dueño, 16-dic-2026)', () => {
  const entrada = { regla: 'entrada_sin_reserva', sev: 'rojo', d: 9, txt: 'e' }, noche = { regla: 'noche_sin_hotel', sev: 'rojo', d: 12, txt: 'n' };
  const hoy = [R.elegirPrimero([noche, entrada], 'osv', HOY)?.regla, R.ordenarFalta([entrada, noche], HOY)[0].regla], orig = { ...R.PRIORIDAD_FALTA };
  let despues; // y PRIORIDAD_FALTA es el único punto: intercambiarla cambia las dos a la vez
  try { R.PRIORIDAD_FALTA.boleto = orig.hospedaje; R.PRIORIDAD_FALTA.hospedaje = orig.boleto; despues = [R.elegirPrimero([noche, entrada], 'osv', HOY)?.regla, R.ordenarFalta([entrada, noche], HOY)[0].regla]; }
  finally { Object.assign(R.PRIORIDAD_FALTA, orig); }
  return { ok: hoy.every(x => x === 'noche_sin_hotel') && despues.every(x => x === 'entrada_sin_reserva'), extra: `hoy=${hoy} despues=${despues}` };
});
fin();
