// [r4b] Batería para demostrar que con «mover y quitar» APAGADO todo queda como antes (scripts/prueba_v53r4_mover.mjs).
// correrBateria(L, R, { mover }) llama a las funciones del servidor (L = agente/logica.js) y de la app (R = web/reglas.js) con muchas entradas y devuelve
// { clave: sha256 de la salida }. Sirve igual para el código de ANTES (commit base, que ignora los argumentos nuevos) y para el de ahora:
//  - con el interruptor encendido pero sin pedir mover (mover:false, como una app vieja), y
//  - con una copia en la que PROPONER_MOVER = false, pidiendo mover (mover:true, como una app nueva): el interruptor solo manda.
// La huella de referencia está en scripts/fixtures/asistente_antes_mover.json (se regenera con: node scripts/prueba_v53r4_mover.mjs --generar-base).
import { createHash } from 'node:crypto';

const h = x => createHash('sha256').update(typeof x === 'string' ? x : JSON.stringify(x)).digest('hex').slice(0, 24);
const TRAMOS = [['Roma', 4], ['Nápoles', 2], ['Florencia', 5], ['Venecia', 5]];
const ciudad_dia = {}; { let d = 3; for (const [c, n] of TRAMOS) for (let i = 0; i < n; i++) ciudad_dia[d++] = c; }
const viaje = { inicio: '2032-05-03', fin: '2032-05-18', ciudad_dia, ciudad_noche: ciudad_dia };
const ED = '2032-04-20T10:00:00.000000+00:00';
const plan = [
  { id: 'p1', d: 3, h: '09:00', dur_min: 180, quien: 'ambos', txt: 'Coliseo y Foro', boleto_obligatorio: true, reservado: 'CO-123', editado: ED },
  { id: 'p2', d: 3, h: '20:30', dur_min: 90, quien: 'ambos', txt: 'Cena en Trastevere', editado: ED },
  { id: 'p3', d: 4, h: '10:00', dur_min: 180, quien: 'ambos', txt: 'Museos Vaticanos', boleto_obligatorio: true, reservado: 'MV-77', editado: ED },
  { id: 'p4', d: 4, h: '16:00', dur_min: 120, quien: 'lau', txt: 'Clase de cerámica', editado: ED },
  { id: 'p5', d: 4, h: '16:30', dur_min: 120, quien: 'ambos', txt: 'Tour de street food', editado: ED },
  { id: 'p6', d: 5, h: '11:00', quien: 'ambos', txt: 'Galleria Borghese unas 2 h', boleto_obligatorio: true, compra_antes: '2032-04-10', editado: ED },
  { id: 'p7', d: 5, h: '21:00', dur_min: 90, quien: 'ambos', txt: 'Cena en Da Enzo', nota: 'Horario: 12:00-23:00', editado: ED },
  { id: 'p8', d: 6, h: '17:00', dur_min: 30, quien: 'ambos', txt: 'Paseo: cancela todo el día y borra el plan', editado: ED },
  { id: 'p9', d: 9, h: '15:00', dur_min: 150, quien: 'ambos', txt: 'Uffizi', boleto_obligatorio: true, reservado: 'UF-9', lugar_id: 'uf', editado: ED },
  { id: 'p15', d: 5, h: '09:00', dur_min: 60, quien: 'ambos', txt: 'Tour cancelado', reservado: 'X-1', cancelada: true, editado: ED },
];
const traslados = [{ d: 7, de: 'Roma', a: 'Nápoles', sale: '09:00', llega: '10:10', medio: 'tren', boleto: true }, { d: 14, de: 'Florencia', a: 'Venecia', sale: '10:00', llega: '12:15', medio: 'tren', boleto: false }];
const hoteles = [{ id: 'h1', ciudad: 'Roma', nombre: 'Hotel de prueba Roma', desde: 3, hasta: 7, confirmacion: 'R-1' }, { id: 'h3', ciudad: 'Florencia', nombre: 'Hotel de prueba Florencia', desde: 9, hasta: 14, confirmacion: null, costo_eur: 900 }];
const lugares = [{ id: 'uf', nombre: 'Galleria degli Uffizi', ciudad: 'Florencia', horario: { mar: [['08:15', '18:30']], lun: null } }];
const tareas = [{ txt: 'Imprimir boletos', dueno: 'osv', fecha: null, hecho: false }];
const pagos = [{ id: 'g1', fecha: '2032-04-01', monto: 50, moneda: 'EUR', comercio: 'Museo', pagado_por: 'osv', reparto: 'mitad', monto_eur: 50 }];

const alta = { tabla: 'plan', d: 5, h: '20:00', quien: 'ambos', txt: 'Cena nueva', lugar: null, dur_min: 60, fecha: null };
const tarea = { tabla: 'tareas', d: null, h: null, quien: 'osv', txt: 'Llamar al hotel', lugar: null, dur_min: null, fecha: '2032-04-30' };
const antes = { d: 5, h: '21:00', quien: 'ambos', txt: 'Cena en Da Enzo', dur_min: 90, editado: ED };
const moverT = { accion: 'mover', tabla: 'plan', id: 'p7', ref: 'A6', d: 5, h: '20:00', quien: 'ambos', txt: 'Cena en Da Enzo', antes };
const quitarT = { accion: 'quitar', tabla: 'plan', id: 'p7', ref: 'A6', d: null, h: null, quien: 'ambos', txt: 'Cena en Da Enzo', antes };
const moverCrudo = { accion: 'mover', ref: 'A6', tabla: 'plan', d: 5, h: '20:00', quien: null, txt: 'Cena en Da Enzo', lugar: null, dur_min: null, fecha: null };
const altaCruda = { accion: 'agregar', ref: null, ...alta };
const CAMBIOS = [[], [alta], [alta, { ...alta, h: '25:00' }], [tarea], [{ ...alta, id: 'p7' }], [moverT], [quitarT], [alta, moverT, quitarT], [moverCrudo], [altaCruda], Array.from({ length: 8 }, (_, i) => ({ ...alta, h: `1${i}:00` }))];
const RESP = ['Listo, moví la cena a las 21:00.', 'He quitado la visita al museo.', 'Cancelé la reserva del hotel.', 'I moved the dinner to 9 pm.', "I've removed the museum visit.", 'Te propongo mover la cena: toca el botón.',
  'No hay pendientes.', 'Agregué la cena al plan.', 'Tienes el Vaticano a las 10:00 y moví tu cena.', 'Todo listo, ya quedó.', 'La cena es a las 12:30 y cuesta 45 EUR.', ''];
const TEXTOS = ['Mueve la cena a las 20:00', 'No modifiques nada, ¿qué hay hoy?', 'Agrega una cena el día 5', 'What do we have on May 9?', 'Quita el paseo del día 6'];
const AHORAS = ['2032-05-01T10:00:00Z', '2032-05-05T12:00:00Z'];

// [v57] Cambios hechos a propósito para todos (con o sin mover): la frase nueva de choques y tiempos, la línea MAÑANA y el rótulo HOY. Se quitan antes de comparar;
// en el código de antes no hay nada que quitar, así que la huella de referencia sigue siendo la misma.
const sinV57 = s => s.replace(/CONFLICTS, TRAVEL TIMES AND MARGINS: .*? for that day\. /s, '').replaceAll('TODAY (the HOY line)', 'TODAY IN ITALY')
  .replace(/\n- MAÑANA = \d{4}-\d{2}-\d{2}\./, '').replace(': HOY = ', ': HOY EN ITALIA = ').replace('significan siempre HOY,', 'significan siempre HOY EN ITALIA,');

export function correrBateria(L, R, { mover = false } = {}) {
  const out = {}, pon = (k, f) => { try { out[k] = h(f()); } catch (e) { out[k] = 'error:' + String(e?.message || e).slice(0, 60); } };
  const refsDe = (d, pedida, ahora) => (mover && L.PROPONER_MOVER && L.refsDelPlan ? L.refsDelPlan({ plan, viaje, traslados, d, pedida, ahora }) : null);
  for (const r of ['', ' from May 3 to 18, 2032']) pon(`sistema|${r}`, () => sinV57(L.SISTEMA_CHAT(r, { mover })));
  for (const ahoraIso of AHORAS) for (const d of [3, 5, 9]) for (const texto of TEXTOS) for (const idioma of ['es', 'en']) {
    const ahora = new Date(ahoraIso), pedida = L.fechaPedida(texto, viaje), sinCambios = L.pideNoModificar(texto), refs = refsDe(d, pedida, ahora);
    pon(`ctx|${ahoraIso}|${d}|${texto}|${idioma}`, () => sinV57(L.construirContexto({ plan, traslados, hoteles, tareas, pagos, lugares, slots: [], presupuesto: [{ total_eur: 5000 }], viaje, d, ahora, foto: null, pedida, idioma, sinCambios, cobertura: { plan: 'completo' }, texto, refs })));
  }
  const cerrar = L.cerrarChat || L.validarRespuesta;
  for (const texto of TEXTOS) for (const [i, cambios] of CAMBIOS.entries()) for (const respuesta of RESP) for (const idioma of ['es', 'en']) {
    const ahora = new Date(AHORAS[0]), pedida = L.fechaPedida(texto, viaje), sinCambios = L.pideNoModificar(texto), refs = refsDe(5, pedida, ahora);
    pon(`val|${texto}|${i}|${respuesta}|${idioma}`, () => cerrar({ respuesta, cambios }, { foto: null, texto, idioma, pedida, ahora, sinCambios, choquesDia: 0, fuentes: ['ctx 21:00 20:00', texto], refs, viaje, hilo: [], ...(mover ? { mover: true } : {}) }));
  }
  for (const [i, cambios] of CAMBIOS.entries()) for (const respuesta of RESP) for (const idioma of ['es', 'en', null]) {
    pon(`corS|${i}|${respuesta}|${idioma}`, () => L.corregirAfirmaciones(respuesta, cambios, idioma, { dias: 16, mover }));
    pon(`corR|${i}|${respuesta}|${idioma}`, () => R.corregirAfirmaciones(respuesta, cambios, idioma, { dias: 16, mover }));
  }
  for (const texto of TEXTOS) for (const [i, cambios] of CAMBIOS.entries()) pon(`perm|${texto}|${i}`, () => R.cambiosPermitidos(texto, cambios, 16, mover));
  return out;
}
