// Fixtures F01 a F07 de la suite de aceptación «Road to 9.0» (sección 8 del plan). Datos 100 % sintéticos: Teo (osv) y Mia (lau), viaje de la demo (mayo de 2032,
// mismos días de la semana que el viaje real), lugares de ejemplo. Nada de esto toca la base real.
// Uso como módulo:   import { F01, F02, ... } from './r9/fixtures.mjs'
// Uso desde Python:  node scripts/r9/fixtures.mjs muestra F01   → JSON del archivo de la demo (web/muestra.js) con el fixture aplicado (para interceptar la carga en Playwright)
//                    node scripts/r9/fixtures.mjs datos F04     → JSON del fixture tal cual
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const clon = x => JSON.parse(JSON.stringify(x));
export const INICIO = '2032-05-03', FIN = '2032-05-18';
export const DIAS_VIAJE = Array.from({ length: 16 }, (_, i) => 3 + i);
// Días por base: Roma 3-6, Nápoles 7-9, Florencia 10-13, Siena 14-15, Venecia 16-18 → noches 4, 3, 4, 2, 2 = 15; cambios de base los días 7, 10, 14, 16.
export const TRAMOS = [['Roma', 4], ['Napoles', 3], ['Florencia', 4], ['Siena', 2], ['Venecia', 3]];
export const NOCHES_POR_BASE = { Roma: 4, Napoles: 3, Florencia: 4, Siena: 2, Venecia: 2 };
export function ciudadDia() { const m = {}; let d = 3; for (const [c, n] of TRAMOS) for (let i = 0; i < n; i++) m[d++] = c; return m; }
// Noche d = la que se duerme del día d al d+1 (hay 15: del 3 al 17).
export function ciudadNoche() { const m = ciudadDia(); delete m[18]; return m; }
export const TRANSICIONES = [{ d: 7, de: 'Roma', a: 'Napoles' }, { d: 10, de: 'Napoles', a: 'Florencia' }, { d: 14, de: 'Florencia', a: 'Siena' }, { d: 16, de: 'Siena', a: 'Venecia' }];
export const ACUERDOS_IDS = ['veto', 'elige', 'empate', 'candado', 'anclas'];
const acuerdo = (id, osv, lau, extra = {}) => ({ id, texto: `Acuerdo de prueba ${id}`, texto_en: `Test agreement ${id}`, osv, lau, ...extra });

// F01 · Viaje vacío parcial: sin hoteles ni boletos; 0/5 acuerdos por persona; 15 cenas por votar (bloqueadas); 0 € registrados y el futuro desconocido.
export function F01() {
  const slots = [], candidatas = [];
  for (const d of DIAS_VIAJE.slice(0, 15)) { slots.push({ id: `r9-d${d}-cena`, d, momento: 'cena', h: '20:30', ancla: true, estado: 'abierto' }); candidatas.push({ slot_id: `r9-d${d}-cena`, lugar_id: 'arm' }, { slot_id: `r9-d${d}-cena`, lugar_id: 'col' }); }
  return {
    id: 'F01', viaje: { inicio: INICIO, fin: FIN, tramos: clon(TRAMOS) }, ciudades: ciudadNoche(), ciudadDia: ciudadDia(),
    hoteles: [], traslados: [], plan: [], tareas: [], pagos: [], votos: [], votos_enviados: [], slots, candidatas,
    acuerdos: ACUERDOS_IDS.map(id => acuerdo(id, false, false)),
    esperado: { noches: 15, transiciones: 4, bases: 5, acuerdosPorPersona: 0, acuerdosTotal: 5, cenasBloqueadas: 15, registradoEur: 0 },
  };
}

// F02 · Alimentación. Los lugares y sus evidencias (forma de la tabla evidencias de la base).
const ev = (lugar_id, campo, valor, extra = {}) => ({ lugar_id, campo, valor, fragmento: typeof valor === 'object' && valor?.nombre ? valor.nombre : null, fuente_url: null, verificado: null, ...extra });
const evOk = (lugar_id, campo, valor) => ev(lugar_id, campo, valor, { fuente_url: `https://ejemplo.test/${lugar_id}`, verificado: '2026-12-08T00:00:00Z' });
export function F02() {
  const lugares = [
    { id: 'arm', nombre: 'Armando al Pantheon', tipo: 'comida', ciudad: 'Roma', lat: 41.8987, lng: 12.4768, veredicto: 'QUEDA', fuente: 'https://ejemplo.test/arm', verificado: '2026-12-08', horario: { lun: [['12:30', '15:00'], ['19:00', '23:00']], dom: null } },
    { id: 'rif', nombre: 'Rifugio Romano', tipo: 'comida', ciudad: 'Roma', lat: 41.9, lng: 12.48, veredicto: null, fuente: null, verificado: null },
    { id: 'seu', nombre: 'Seu Pizza (ejemplo)', tipo: 'comida', ciudad: 'Roma', lat: 41.89, lng: 12.47, veredicto: 'DUDOSO', fuente: 'https://ejemplo.test/seu', verificado: '2026-12-08' },
    { id: 'dk', nombre: 'Drink Kong (ejemplo)', tipo: 'bar', ciudad: 'Roma', lat: 41.9, lng: 12.476, veredicto: 'QUEDA', fuente: 'https://ejemplo.test/dk', verificado: '2026-12-08', zona: 'Campo Marzio' },
  ];
  const evidencias = [
    evOk('arm', 'plato_lau', { nombre: 'cacio e pepe' }), evOk('arm', 'plato_osv', { nombre: 'amatriciana' }), evOk('arm', 'alerta:pecera', { valor: 'no', base: 'carta' }),
    // Rifugio: platos SIN fuente ni fecha (menú no comprobado) y pecera «no» solo porque OpenStreetMap lo clasifica como vegetariano (base tipo_local): no prueba la condición física del local.
    ev('rif', 'plato_lau', { nombre: 'pasta al pomodoro' }), ev('rif', 'plato_osv', { nombre: 'abbacchio' }), ev('rif', 'alerta:pecera', { valor: 'no', base: 'tipo_local' }),
    // Rifugio B (variante): menú con fuente pero la pecera «no» solo se infiere de que la carta no lista mariscos vivos.
    // Seu Pizza: horario del martes dudoso (fuentes en conflicto).
    evOk('seu', 'plato_lau', { nombre: 'margherita' }), evOk('seu', 'plato_osv', { nombre: 'diavola' }), evOk('seu', 'alerta:pecera', { valor: 'no', base: 'carta' }),
    evOk('seu', 'horario', { texto: 'Martes: una fuente dice abierto y otra cerrado', estado: 'conflicto' }),
    // Bar de Campo Marzio: tipo_local bar (OSM).
    evOk('dk', 'tipo_local', { amenity: 'bar' }), evOk('dk', 'plato_lau', { nombre: 'snack' }), evOk('dk', 'plato_osv', { nombre: 'snack' }), evOk('dk', 'alerta:pecera', { valor: 'no', base: 'formato' }),
  ];
  // Armando: slot explícito de la CENA del día 3 a las 20:30 (momento = cena), con su candidata.
  const slots = [{ id: 'r9-d3-cena', d: 3, momento: 'cena', h: '20:30', ancla: true, estado: 'elegido', elegido: 'arm' }];
  return { id: 'F02', lugares, evidencias, slots, candidatas: [{ slot_id: 'r9-d3-cena', lugar_id: 'arm' }], esperado: { armandoSoloCena: true, rifugioConfirmado: false, seuMartesConfirmado: false, drinkKongEsOpcionDeComida: false } };
}

// F03 · Itinerario (día 3 = lunes 3 de mayo; día 5 = miércoles).
export function F03() {
  const plan = [
    { id: 'r9-fco', d: 3, h: '10:20', quien: 'lau', txt: 'Mia aterriza en Fiumicino (FCO)', txt_en: 'Mia lands at Fiumicino (FCO)', dur_min: 0 },
    { id: 'r9-enc', d: 3, h: '11:00', quien: 'ambos', txt: 'Encuentro con Mia en Termini', txt_en: 'Meet Mia at Termini', dur_min: 30 },
    { id: 'r9-bor', d: 5, h: '17:00', quien: 'ambos', txt: 'Galleria Borghese', dur_min: 120, boleto_obligatorio: true },
    { id: 'r9-qa', d: 5, h: '18:10', quien: 'ambos', txt: 'QA Prueba de choque', dur_min: 30 },
    { id: 'r9-mann1', d: 8, h: '09:30', quien: 'ambos', txt: 'Museo Archeologico Nazionale (MANN)', dur_min: 120, lat: 40.8535, lng: 14.2505 },
    { id: 'r9-mann2', d: 8, h: '10:00', quien: 'ambos', txt: 'Museo Archeologico Nazionale', dur_min: 120, lat: 40.8535, lng: 14.2505 },
    { id: 'r9-bienal', d: 16, h: '10:00', quien: 'ambos', txt: 'Bienal de Venecia', dur_min: 180, boleto_obligatorio: true },
  ];
  const tareas = [{ id: 'r9-tb', txt: 'Comprar boletos de la Bienal el 17 de mayo', hecho: false, dueno: 'osv' }];
  // Actividades por separado y una compartida (para T23): Teo y Mia hacen cosas distintas a la misma hora el día 4.
  const separadas = [
    { id: 'r9-s1', d: 4, h: '20:00', quien: 'osv', txt: 'Cena de Teo (sola)', dur_min: 90 },
    { id: 'r9-s2', d: 4, h: '20:30', quien: 'lau', txt: 'Cena de Mia (sola)', dur_min: 90 },
    { id: 'r9-c1', d: 4, h: '12:00', quien: 'ambos', txt: 'Paseo compartido', dur_min: 90 },
    { id: 'r9-c2', d: 4, h: '12:30', quien: 'osv', txt: 'Café de Teo', dur_min: 60 },
  ];
  return { id: 'F03', plan, tareas, separadas, esperado: { margenMin: 40, margenRecomendadoMin: [75, 90], choqueBorgheseQA: true, manDuplicado: true, bienal: { tarea: 17, plan: 16 } } };
}

// F04 · Finanzas. osv = A, lau = B. «reparto» = quién carga con el costo: mitad | osv | lau.
export function F04() {
  const pagos = [
    { id: 'f4-hotel', monto: 600, moneda: 'EUR', pagado_por: 'osv', reparto: 'mitad', categoria: 'hospedaje', comercio: 'Hotel de prueba', fecha: '2032-05-03' },
    { id: 'f4-cena', monto: 80, moneda: 'EUR', pagado_por: 'lau', reparto: 'mitad', categoria: 'comida', comercio: 'Cena de prueba', fecha: '2032-05-04' },
    { id: 'f4-entrada', monto: 30, moneda: 'EUR', pagado_por: 'lau', reparto: 'osv', categoria: 'entrada', comercio: 'Entrada de prueba', fecha: '2032-05-05' },
  ];
  return { id: 'F04', pagos, esperado: { total: 710, costoA: 370, costoB: 340, saldoBDebeA: 230 } };
}

// F05 · Documentos: archivo sintético ligado a una reserva; cuentas A, B y C (C no es miembro); dispositivos A y B.
export function F05() {
  return { id: 'F05', reserva: { id: 'r9-res1', tipo: 'plan', ref: 'r9-bor', codigo: 'R9TEST1' }, archivo: { nombre: 'r9_boleto_sintetico.pdf', bytes: Buffer.from('%PDF-1.1\n%R9 fixture sintetico\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n').toString('base64'), mime: 'application/pdf' },
    cuentas: ['a@prueba.local', 'b@prueba.local', 'c@prueba.local'], dispositivos: { A: 'local', B: 'sin guardar' }, esperado: { cLeeDocumento: false, bAfirmaDisponibleLocal: false } };
}

// F06 · Acuerdos: cinco acuerdos versionados; aceptados 0, 1 o 5 por persona; texto cambiado; revocación.
export function F06(aceptados = 0, quien = ['osv', 'lau']) {
  return ACUERDOS_IDS.map((id, i) => acuerdo(id, quien.includes('osv') && i < aceptados, quien.includes('lau') && i < aceptados, { version: 1 }));
}
export function F06_empate() {
  // Dos cenas ya decididas por empate: la última la decidió osv → el siguiente empate lo decide lau.
  return [{ id: 's1', d: 3, momento: 'cena', decidido_por: 'lau', decidido_en: '2026-12-01T10:00:00Z' }, { id: 's2', d: 4, momento: 'cena', decidido_por: 'osv', decidido_en: '2026-12-02T10:00:00Z' }];
}

// F07 · Evidencia: fuente reciente pero tarifa obsoleta; precio de sandbox; horario contradictorio; ruta sin punto; dato ausente.
export function F07() {
  return {
    id: 'F07',
    tarifaObsoleta: { id: 'tar1', concepto: 'Boleto de transporte urbano', precio_eur: 1.5, consultado: '2026-12-09', vigente_desde: '2019-01-01', vigente_hasta: '2023-12-31', fuente: 'https://ejemplo.test/tarifas' },
    tarifaVeneciaResidente: { id: 'tar2', concepto: 'Venecia: tarifa de residente', precio_eur: 1.5, elegible: 'residentes', fuente: 'https://ejemplo.test/venecia' },
    precioSandbox: { hotel: 'Hotel de prueba', precio: 123, origen: 'sandbox' },
    horarioContradictorio: { lugar: 'Mattatoio (ejemplo)', fuentes: [{ texto: 'abre 10:00', fuente: 'https://ejemplo.test/a' }, { texto: 'abre 14:00', fuente: 'https://ejemplo.test/b' }] },
    rutaSinPunto: { de: { lat: 41.9, lng: 12.48 }, a: null },
    datoAusente: { lugar: 'Sin datos (ejemplo)', horario: null },
  };
}

export const TODOS = { F01, F02, F03, F04, F05, F06, F07 };

// Para el navegador: la muestra de la demo (web/muestra.js es `export default {…}` en JSON) con uno o varios fixtures encima (se aplican en orden).
export function muestraCon(carpetaWeb, ids, parche = {}) {
  const src = readFileSync(join(carpetaWeb, 'muestra.js'), 'utf8'); const j = JSON.parse(src.slice(src.indexOf('export default') + 'export default'.length).trim().replace(/;$/, ''));
  for (const idFixture of [].concat(ids)) {
    const f = TODOS[idFixture]?.() || {};
    if (idFixture === 'F01') { Object.assign(j, { hoteles: [], traslados: [], plan: [], tareas: [], pagos: [], votos: [], slots: f.slots, candidatas: f.candidatas, acuerdos: f.acuerdos }); j.viaje = [{ id: 1, inicio: INICIO, fin: FIN, tramos: clon(TRAMOS) }]; }
    if (idFixture === 'F02') { const ids2 = ['arm', 'rif', 'seu', 'dk']; j.lugares = [...j.lugares.filter(l => !ids2.includes(l.id)), ...f.lugares]; j.evidencias = [...(j.evidencias || []).filter(e => !ids2.includes(e.lugar_id)), ...f.evidencias]; j.slots = [...(j.slots || []).filter(x => x.id !== 'r9-d3-cena' && x.id !== 'd03-cena'), ...f.slots]; j.candidatas = [...(j.candidatas || []).filter(x => x.slot_id !== 'd03-cena'), ...f.candidatas]; j.votos = []; }
    // [árbitro] La fila de QA lleva la marca de prueba de la app (origen = 'prueba'; en pagos, fuente = 'prueba'): se ve y queda en el historial, pero no entra en pendientes ni en el denominador de Reservas.
    if (idFixture === 'F03') { j.plan = [...f.plan.map(p => p.id === 'r9-qa' ? { ...p, origen: 'prueba' } : p), ...f.separadas]; j.tareas = f.tareas; }
    if (idFixture === 'F04') j.pagos = f.pagos;
    if (idFixture === 'F06') j.acuerdos = F06(0);
  }
  return { ...j, ...parche };
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1] && process.argv[2]) {
  const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
  if (process.argv[2] === 'muestra') console.log(JSON.stringify(muestraCon(join(raiz, 'web'), process.argv[3].split('+'), process.argv[4] ? JSON.parse(process.argv[4]) : {})));
  else console.log(JSON.stringify(TODOS[process.argv[3]]()));
}
