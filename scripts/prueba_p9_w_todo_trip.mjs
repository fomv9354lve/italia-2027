// Road to 9.0 · paquete w_todo_trip: lógica pura de To do, Reservas y Documentos. Cada comprobación lleva el ID del hallazgo (A1 a A11, B2).
// Correr: node scripts/prueba_p9_w_todo_trip.mjs        Contra la base (debe fallar): WEB_DIR=/ruta/a/la/base/web node scripts/prueba_p9_w_todo_trip.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const WEB = process.env.WEB_DIR ? resolve(process.env.WEB_DIR) : resolve(RAIZ, 'web');
const imp = f => import(pathToFileURL(resolve(WEB, f)).href);
const R = await imp('reglas.js'), L = await imp('reservas_logica.js');
const SEDES = JSON.parse(readFileSync(resolve(RAIZ, 'datos/entradas_oficial.json'), 'utf8')).sedes;
R.configurarFechas({ inicio: '2032-05-03', fin: '2032-05-18' }); R.setIdioma('es'); Object.assign(R.NOMBRES, { osv: 'Teo', lau: 'Mia' });
let n = 0, fallas = 0;
const ok = (nom, f) => { try { f(); n++; console.log('  ok', nom); } catch (e) { fallas++; console.log('  FALLA', nom, '|', String(e.message).split('\n')[0].slice(0, 300)); process.exitCode = 1; } };
const hoy = new Date('2032-04-01T12:00:00Z');
const ciudades = {}; for (let d = 3; d <= 18; d++) ciudades[d] = d <= 6 ? 'Roma' : d <= 9 ? 'Napoles' : d <= 13 ? 'Florencia' : d <= 15 ? 'Siena' : 'Venecia';
const vacio = { plan: [], traslados: [], hoteles: [], tareas: [], slots: [], candidatas: [], votos: [], acuerdos: [], ciudades, pagos: [], lugares: [], perfil: [] };
const plan = [
  { id: 'col', d: 4, h: '09:30', quien: 'ambos', txt: 'Coliseo, Foro Romano y Palatino' },
  { id: 'bor', d: 5, h: '17:00', quien: 'ambos', txt: 'Galleria Borghese', boleto_obligatorio: true },
  { id: 'vat', d: 6, h: '08:30', quien: 'ambos', txt: 'Museos Vaticanos y Capilla Sixtina', boleto_obligatorio: true },
  { id: 'uff', d: 11, h: '09:00', quien: 'ambos', txt: 'Galería Uffizi' },
  { id: 'aca', d: 12, h: '09:00', quien: 'ambos', txt: "Galleria dell'Accademia (David)" },
  { id: 'bie', d: 16, h: '10:00', quien: 'ambos', txt: 'Bienal de Venecia', boleto_obligatorio: true },
];
const t = (id, txt, x = {}) => ({ id, txt, hecho: false, dueno: 'osv', ...x });
const tareas = [t('t1', 'Reservar hotel en Roma'), t('t2', 'Reservar hotel en Nápoles'), t('t3', 'Reservar hotel en Florencia'), t('t4', 'Comprar tren Roma a Nápoles'),
  t('t5', 'Comprar boletos Galleria Borghese'), t('t6', 'Comprar boletos Museos Vaticanos'), t('t7', 'Comprar boletos de la Bienal el 17 de mayo', { fecha: '2032-05-17' }),
  t('t8', 'Revisar visa de Estados Unidos (escala en JFK)'), t('t9', 'Revisar ETIAS en marzo'), t('t10', 'Comprar adaptador de enchufe')];
// Los avisos agrupados como los junta To do: una fila por estancia sin hotel.
const agrupa = H => { const out = [], hs = H.filter(h => h.regla === 'noche_sin_hotel'), porC = {}; for (const h of hs) (porC[h.ciudad] ||= []).push(h.d); for (const [c, ds] of Object.entries(porC)) out.push({ ...hs.find(h => h.ciudad === c), d: ds[0], ciudad: c, noches: ds }); return [...H.filter(h => h.regla !== 'noche_sin_hotel'), ...out]; };
const sinSedes = () => L.fijarSedes?.([]);
const conSedes = () => L.fijarSedes(SEDES);

// ---- A1 / C5: una sola fuente de verdad ----
ok('A1 las tareas sin fecha que repiten un hotel, un traslado o una entrada se cuentan una sola vez', () => {
  sinSedes();
  const E = { ...vacio, plan, tareas }, H = agrupa(R.revisar(E, hoy)).filter(h => h.sev !== 'info' && h.regla !== 'tarea');
  const v = R.vincularTareas(H, tareas, { plan });
  const ids = v.unidos.map(x => x.t.id).sort();
  assert.deepEqual(ids, ['t1', 't2', 't3', 't4', 't5', 't6'], 'cinco duplicados inequívocos: tres hoteles, el tren, Borghese y Vaticano');
  const c = R.contarFalta(H, tareas, { plan });
  assert.equal(c.unidas, 6); assert.equal(c.total, c.itinerario + c.tareas); assert.equal(c.tareas, 4, 'quedan la Bienal (fecha distinta), visa, ETIAS y el adaptador');
});
ok('A1 el mismo caso con hotel de dos bases en la misma ciudad no se une a ciegas (ambiguo = posible)', () => {
  sinSedes();
  const ciu2 = { ...ciudades }; for (let d = 14; d <= 15; d++) ciu2[d] = 'Roma'; ciu2[16] = 'Venecia';
  // avisos por noche, sin agrupar: seis noches de Roma en dos estancias; una sola tarea no se une a ninguna a ciegas
  const E = { ...vacio, ciudades: ciu2, plan: [], tareas: [t('x', 'Reservar hotel en Roma')] }, H = R.revisar(E, hoy).filter(h => h.sev !== 'info' && h.regla === 'noche_sin_hotel');
  const v = R.vincularTareas(H, E.tareas, { plan: [] }); assert.equal(v.unidos.length, 0); assert.ok(v.posibles.length >= 2);
});
ok('A1 una tarea hecha no da por cubierta la obligación y el renglón lo dice (hechasSinConfirmar)', () => {
  sinSedes();
  const tt = tareas.map(x => ['t1', 't4', 't5'].includes(x.id) ? { ...x, hecho: true } : x), E = { ...vacio, plan, tareas: tt }, H = agrupa(R.revisar(E, hoy)).filter(h => h.sev !== 'info' && h.regla !== 'tarea');
  const v = R.vincularTareas(H, tt, { plan });
  assert.deepEqual(v.hechasSinConfirmar.map(x => x.t.id).sort(), ['t1', 't4', 't5']);
  assert.ok(H.some(h => h.regla === 'noche_sin_hotel' && h.ciudad === 'Roma'), 'el aviso de Roma sigue');
  assert.ok(H.some(h => h.regla === 'entrada_sin_reserva' && h.evidencia.id === 'bor'), 'el aviso de Borghese sigue');
});
ok('A1 al revés: si el dato ya cubre la obligación, la tarea ligada sale como ya cubierta y no cuenta', () => {
  sinSedes();
  const hoteles = [{ id: 'h1', nombre: 'Hotel Roma', ciudad: 'Roma', desde: 3, hasta: 7, confirmacion: 'HR-1' }], traslados = [{ id: 'tr1', d: 7, de: 'Roma', a: 'Napoles', boleto: 'TRN-1' }];
  const pl = plan.map(p => p.id === 'bor' ? { ...p, reservado: 'BOR-1' } : p), E = { ...vacio, plan: pl, tareas, hoteles, traslados }, H = agrupa(R.revisar(E, hoy)).filter(h => h.sev !== 'info' && h.regla !== 'tarea');
  const cub = R.tareasYaCubiertas(H, E, tareas); assert.deepEqual(cub.map(x => x.t.id).sort(), ['t1', 't4', 't5']);
  const c = R.contarFalta(H, tareas, { plan: pl, cubiertas: cub.map(x => x.t.id) }), sin = R.contarFalta(H, tareas, { plan: pl });
  assert.equal(c.cubiertas, 3); assert.equal(sin.total - c.total, 3, 'las tres tareas cubiertas dejan de contarse');
  assert.equal(R.tareasYaCubiertas(H, E, tareas.map(x => x.id === 't1' ? { ...x, hecho: true } : x)).some(x => x.t.id === 't1'), false, 'una tarea ya cerrada no se ofrece');
});
ok('A1 una tarea con otra fecha que la de su obligación cubierta no se da por cubierta', () => {
  sinSedes();
  const pl = plan.map(p => p.id === 'bie' ? { ...p, reservado: 'BIE-1' } : p), E = { ...vacio, plan: pl, tareas: [tareas[6]] }, H = agrupa(R.revisar(E, hoy)).filter(h => h.sev !== 'info' && h.regla !== 'tarea');
  assert.equal(R.tareasYaCubiertas(H, E, E.tareas).length, 0);
});

// ---- A2: fecha de la tarea distinta a la del plan ----
ok('A2 Bienal 17 en la tarea y 16 en el plan: posible repetido (no se funde), con las dos salidas para conciliar', () => {
  sinSedes();
  const E = { ...vacio, plan, tareas: [tareas[6]] }, H = agrupa(R.revisar(E, hoy)).filter(h => h.sev !== 'info' && h.regla !== 'tarea');
  const v = R.vincularTareas(H, E.tareas, { plan }); assert.equal(v.unidos.length, 0); assert.equal(v.posibles.length, 1);
  assert.equal(R.contarFalta(H, E.tareas, { plan }).posibles, 1);
  const sf = L.sentidosFecha(E.tareas[0], plan, R.DIAS); assert.equal(sf.fechaPlan, '2032-05-16'); assert.equal(sf.igualarTarea.fecha, '2032-05-16'); assert.equal(sf.moverPlan.d, 17); assert.equal(plan.find(p => p.id === 'bie').d, 16);
});

// ---- A3 / C2: entradas de sedes con boleto ----
ok('A3 la lista oficial trae Coliseo, Uffizi y Academia con su página oficial (no se inventa ninguna sede)', () => {
  for (const id of ['colosseo', 'uffizi', 'accademia']) { const s = SEDES.find(x => x.id === id); assert.ok(s, id); assert.ok(L.httpsUrl(s.compra_oficial), id + ' sin página https'); }
});
ok('A3 con las sedes cargadas, Coliseo, Uffizi y Academia cuentan como requisito aunque nadie las marcó', () => {
  conSedes();
  const r = L.requisitos(plan).map(p => p.id); assert.deepEqual(r.sort(), ['aca', 'bie', 'bor', 'col', 'uff', 'vat']);
  assert.deepEqual(L.cuentaReservas(plan), { total: 6, ok: 0 });
  const det = L.detectadasPorSede(plan);
  assert.deepEqual(L.requisitos(plan).filter(p => L.origenRequisito(p, det) === 'sede').map(p => p.id).sort(), ['aca', 'col', 'uff'], 'solo esas tres son «detectadas por la sede»; las marcadas no');
  assert.equal(L.origenRequisito(plan[1], det), 'marcada');
  sinSedes(); assert.deepEqual(L.cuentaReservas(plan), { total: 3, ok: 0 }, 'sin sedes cargadas queda como antes');
});
ok('A3 los avisos de boleto (To do) también incluyen lo detectado y lo rotulan', () => {
  conSedes();
  const H = R.revisar({ ...vacio, plan }, hoy).filter(h => h.regla === 'entrada_sin_reserva');
  assert.equal(H.length, 6); assert.deepEqual(H.filter(h => h.detectada).map(h => h.evidencia.id).sort(), ['aca', 'col', 'uff']);
  assert.equal(R.fotoViaje({ ...vacio, plan }, H, { cargadas: ['viaje', 'plan', 'hoteles', 'traslados', 'slots', 'candidatas', 'votos', 'votos_enviados', 'acuerdos', 'pagos', 'tareas', 'lugares'], yo: 'osv', dia: 11, idioma: 'es', ciudadNoche: ciudades }).dominios.entradas.obligatorias, 6, 'el asistente ve lo mismo que To do');
  sinSedes();
});
ok('A3 «no requiere boleto» (plan.sin_boleto) saca la actividad de la cuenta y de los avisos; reservarla la cuenta como reservada', () => {
  conSedes();
  const pl = plan.map(p => p.id === 'col' ? { ...p, sin_boleto: true } : p.id === 'uff' ? { ...p, reservado: 'UF-1' } : p);
  assert.deepEqual(L.cuentaReservas(pl), { total: 5, ok: 1 });
  assert.ok(!R.revisar({ ...vacio, plan: pl }, hoy).some(h => h.regla === 'entrada_sin_reserva' && h.evidencia.id === 'col'));
  sinSedes();
});
ok('A3 una sede nombrada por dos visitas reales (como MANN duplicado) no desaparece (una entrada si se enciman el mismo día) y no recibe enlace (vuelta4b R2); la detección ya no depende de la columna sin_boleto (R3)', () => {
  // vuelta4b: antes la sede ambigua no se detectaba y desaparecían las dos; ahora cuenta una entrada y se marca como posible repetido (el enlace sigue omitido: no se adivina cuál es la buena).
  const mann = [{ id: 'm1', d: 8, h: '09:30', txt: 'Museo Archeologico Nazionale (MANN)' }, { id: 'm2', d: 8, h: '10:00', txt: 'Museo Arqueológico Nacional' }];
  conSedes(); assert.equal(L.requisitos(mann).length, 1, 'se enciman el mismo día: una entrada'); assert.ok(L.emparejarSedes(mann, SEDES).ambiguas.has('mann'));
  L.fijarSedes(SEDES); assert.equal(L.requisitos(plan).length, 6, 'la columna ya no apaga la detección'); sinSedes();
});
ok('A3 las filas de prueba no se detectan ni se cuentan', () => {
  conSedes(); const pl = [...plan, { id: 'qa', d: 7, txt: 'Galería Uffizi QA', origen: 'prueba' }];
  assert.equal(L.requisitos(pl).length, 6); assert.equal(L.cuentaReservas(pl).total, 6); sinSedes();
});

// ---- A4 / A11: conteo y fechas ----
ok('A4 el conteo incluye las tareas manuales sin duplicar las ligadas y dice cuántas tienen fecha límite', () => {
  conSedes();
  const E = { ...vacio, plan, tareas }, H = agrupa(R.revisar(E, hoy)).filter(h => h.sev === 'rojo' || h.sev === 'ambar'), c = R.contarFalta(H, tareas, { plan });
  assert.equal(c.total, c.itinerario + c.tareas); assert.equal(c.unidas, 6); assert.ok(c.tareas >= 4);
  assert.equal(c.conFecha, H.filter(h => h.regla !== 'tarea' && (h.limite || h.apertura)).length + 2, 'la Bienal con fecha y ETIAS con «en marzo» (ya sin las ligadas)');
  sinSedes();
});
ok('A11 la apertura de venta se calcula con el dato de la sede y se mueve con la actividad; ordena por ella', () => {
  const col = SEDES.find(s => s.id === 'colosseo'), bie = SEDES.find(s => s.id === 'biennale');
  assert.equal(L.ventaAbre(col, { d: 4 }), '2032-04-04'); assert.equal(L.ventaAbre(col, { d: 5 }), '2032-04-05'); assert.equal(L.ventaAbre(bie, { d: 16 }), '2026-12-01');
  const o = R.ordenarFalta([{ regla: 'entrada_sin_reserva', sev: 'rojo', d: 4, apertura: '2032-04-04' }, { regla: 'entrada_sin_reserva', sev: 'rojo', d: 16, apertura: '2026-12-01' }], hoy);
  assert.equal(o[0].d, 16, 'la que ya está a la venta va antes');
});

// ---- A5: lo que impide viajar ----
ok('A5 documentos de viaje en español e inglés se clasifican; «esta semana» no', () => {
  for (const x of ['Revisar visa de Estados Unidos', 'Revisar ETIAS en marzo', 'Check ESTA before the flight', 'Renovar pasaporte', 'Check passport validity', 'Permiso de entrada', 'Travel permit', 'Seguro obligatorio', 'Get the mandatory travel insurance']) assert.equal(R.esDocViaje({ txt: x }), true, x);
  for (const x of ['Comprar adaptador de enchufe', 'Llamar esta semana', 'Reservar hotel en Roma']) assert.equal(R.esDocViaje({ txt: x }), false, x);
});
ok('A5 «en marzo» = último día de marzo del año que va antes del viaje; una fecha propia manda; sin nada, sin fecha', () => {
  assert.equal(R.fechaLimiteTarea({ txt: 'Revisar ETIAS en marzo' }), '2032-03-31'); assert.equal(R.fechaLimiteTarea({ txt: 'Check ETIAS in March' }), '2032-03-31');
  assert.equal(R.fechaLimiteTarea({ txt: 'Revisar ETIAS en marzo', fecha: '2032-02-10' }), '2032-02-10'); assert.equal(R.fechaLimiteTarea({ txt: 'Revisar visa de Estados Unidos' }), null);
  assert.equal(R.fechaLimiteTarea({ txt: 'Visa en junio' }), '2031-06-30', 'un mes que no cabe antes de mayo es del año anterior');
});
ok('A5 el grupo de una tarea que impide viajar va antes que choques, boletos, hoteles y votaciones', () => {
  const impide = { tarea: true, impide: true, fecha: null }, voto = { regla: 'ancla_sin_decidir', sev: 'ambar', d: 3 }, choque = { regla: 'choque_horario', sev: 'rojo', d: 3 };
  const o = R.ordenarFalta([voto, choque, { regla: 'entrada_sin_reserva', sev: 'rojo', d: 5 }, impide], hoy); assert.equal(o[0], impide); assert.equal(o[o.length - 1], voto);
});

// ---- C6: idiomas ----
ok('C6 el aviso de entrada usa el nombre de la actividad en el idioma de la persona (txt_en) y cae al txt si no lo trae', () => {
  sinSedes();
  const pl = [{ id: 'p', d: 3, h: '15:00', txt: 'Panteón, Navona y Trevi', txt_en: 'Pantheon, Navona and Trevi', boleto_obligatorio: true }, { id: 'q', d: 5, h: '10:00', txt: 'Galleria Borghese', boleto_obligatorio: true }];
  R.setIdioma('en'); const en = R.revisar({ ...vacio, plan: pl }, hoy).filter(h => h.regla === 'entrada_sin_reserva').map(h => h.txt); R.setIdioma('es');
  const es = R.revisar({ ...vacio, plan: pl }, hoy).filter(h => h.regla === 'entrada_sin_reserva').map(h => h.txt);
  assert.ok(en[0].startsWith('Pantheon, Navona and Trevi:') && !/Panteón/.test(en[0]), en[0]); assert.ok(en[1].startsWith('Galleria Borghese:')); assert.ok(es[0].startsWith('Panteón, Navona y Trevi:'), es[0]);
});

// ---- B2: el boleto conserva su día ----
ok('B2 el índice de Documentos lleva el día de la reserva (reservado_d) junto al de la actividad', () => {
  const f = L.indiceDocs({ plan: [{ id: 'a', d: 6, h: '10:00', txt: 'Galleria Borghese', boleto_obligatorio: true, reservado: 'BOR-77', reservado_d: 5 }], guardados: new Map() }).find(x => x.id === 'a');
  assert.equal(f.otroDia, true); assert.equal(f.reservado_d, 5); assert.equal(f.d, 6); assert.equal(f.codigo, 'BOR-77');
});
console.log(`\n${n} bien, ${fallas} fallas`);
