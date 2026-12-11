// Road to 9.0 · lógica pura de reglas: T05, T06, T13, T14, T16, T20, T21, T22, T23, T24 (plan §3, §5, §8). Llama a web/reglas.js, web/comer.js,
// web/hoteles.js y web/motor/margen.js tal cual. Una comprobación que hoy falla porque la app aún no lo hace es un resultado válido.
// Correr: nice -n 15 node scripts/prueba_r9_reglas.mjs     (o con otra copia: R9_WEB=/ruta/web)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { chk, seguro, fin } from './r9/chk.mjs';
import { F01, F02, F03, F06, F06_empate, TRANSICIONES, DIAS_VIAJE } from './r9/fixtures.mjs';
const WEB = process.env.R9_WEB || join(dirname(fileURLToPath(import.meta.url)), '..', 'web');
const R = await import(join(WEB, 'reglas.js')), C = await import(join(WEB, 'comer.js')), H = await import(join(WEB, 'hoteles.js')), M = await import(join(WEB, 'motor/margen.js'));
const APP = readFileSync(join(WEB, 'app.js'), 'utf8');
const Gc = await import(join(WEB, 'gastos_logica.js'));
R.configurarFechas({ inicio: '2032-05-03', fin: '2032-05-18' }); Object.assign(R.NOMBRES, { osv: 'Teo', lau: 'Mia' }); R.setIdioma('es');
const HOY = new Date('2026-12-10T12:00:00Z');
const f01 = F01();
const E = (extra = {}) => ({ lugares: [], slots: [], candidatas: [], votos: [], hoteles: [], traslados: [], pagos: [], tareas: [], plan: [], acuerdos: [], ciudades: f01.ciudades, ...extra });
const rev = (e, regla) => R.revisar(e, HOY).filter(h => !regla || h.regla === regla);
const exportsCon = (re) => [R, C, H].flatMap(m => Object.keys(m)).filter(k => re.test(k));

// ================= T05 · franja de comida explícita =================
{
  const f2 = F02(), arm = f2.lugares.find(l => l.id === 'arm');
  // Con la franja explícita en la evidencia (comidas: ['cena']), Armando sale solo en la cena.
  const evs = [...f2.evidencias, { lugar_id: 'arm', campo: 'confianza', valor: { confianza: 'alta', comidas: ['cena'] }, fuente_url: 'https://ejemplo.test/arm', verificado: '2026-12-08T00:00:00Z' }];
  const o = C.opcionesComida({ lugares: [arm], evidencias: evs, d: 3, ciudad: 'Roma', n: 6 });
  chk('T05', 'F02 Armando con franja explícita «cena»: no está en la lista del almuerzo del día 3', !o.almuerzo.some(f => f.id === 'arm') && o.cena.some(f => f.id === 'arm'), `almuerzo=${o.almuerzo.map(f => f.id)} cena=${o.cena.map(f => f.id)}`);
  // Sin franja en la evidencia, pero con un slot explícito de CENA a las 20:30: la franja viene del dato del slot, no del nombre ni del horario del restaurante.
  const o2 = C.opcionesComida({ lugares: [arm], evidencias: f2.evidencias, d: 3, ciudad: 'Roma', n: 6, slots: f2.slots });
  chk('T05', 'F02 Armando 20:30 es la cena del día 3 (slot explícito): no aparece en el almuerzo aunque su horario abra a mediodía', !o2.almuerzo.some(f => f.id === 'arm') && o2.cena.some(f => f.id === 'arm'), `almuerzo=${o2.almuerzo.map(f => f.id)} cena=${o2.cena.map(f => f.id)} (opcionesComida no recibe ni usa el slot explícito)`);
  const ficha = C.fichaComida(arm, f2.evidencias);
  chk('T05', 'F02 la ficha sin franja explícita no se da por «almuerzo y cena» (comidas desconocido ≠ ambas)', ficha.comidas !== null || !o2.almuerzo.some(f => f.id === 'arm'), `comidas=${JSON.stringify(ficha.comidas)}; sin dato de franja, Armando entra en las dos listas`);
  // El plan del día 3 con Armando a las 20:30 no debe ofrecer un hueco de almuerzo en conflicto: sugerirHoraComida usa solo horarios estructurados.
  const s = C.sugerirHoraComida({ opciones: [{ franjas: { 1: [[750, 900], [1140, 1380]] } }], d: 3, ocupados: [[1230, 1320]] });
  chk('T05', 'sugerirHoraComida con Armando ocupando 20:30-22:00 propone hora libre dentro de un horario estructurado', s.tipo === 'hora', JSON.stringify(s));
  chk('T05', 'sugerirHoraComida sin horario estructurado no inventa hora', C.sugerirHoraComida({ opciones: [{ franjas: null }], d: 3 }).tipo === 'sin_datos', '');
}

// ================= T06 · acuerdos pendientes bloquean votos =================
{
  const a0 = F06(0), a1 = F06(1), a5 = F06(5);
  chk('T06', 'F06 0 de 5 aceptados: las reglas de voto NO están vigentes', R.reglasVotoAceptadas(a0) === false, '');
  chk('T06', 'F06 1 de 5 por cada uno: no vigentes (falta aceptar los demás)', R.reglasVotoAceptadas(a1) === false, '');
  chk('T06', 'F06 5 de 5 por los dos: vigentes', R.reglasVotoAceptadas(a5) === true, '');
  chk('T06', 'F06 0/5: faltan los dos (osv y lau)', JSON.stringify(R.faltanReglasDeVoto(a0)) === '["osv","lau"]', JSON.stringify(R.faltanReglasDeVoto(a0)));
  const soloOsv = F06(5, ['osv']);
  chk('T06', 'F06 solo uno aceptó los 5: no vigentes y falta solo el otro', R.reglasVotoAceptadas(soloOsv) === false && JSON.stringify(R.faltanReglasDeVoto(soloOsv)) === '["lau"]', JSON.stringify(R.faltanReglasDeVoto(soloOsv)));
  const revocado = F06(5).map(a => a.id === 'veto' ? { ...a, lau: false } : a);
  chk('T06', 'revocar un acuerdo ya aceptado por los dos corta la vigencia de inmediato', R.reglasVotoAceptadas(revocado) === false, '');
  // Con 0/5 la lista de pendientes no debe invitar a votar («Tu turno»), sino a aceptar las reglas.
  const hall = rev(E({ acuerdos: a0, slots: f01.slots.slice(0, 3), candidatas: f01.candidatas.filter(c => ['r9-d3-cena', 'r9-d4-cena', 'r9-d5-cena'].includes(c.slot_id)), yo: 'osv', votos_enviados: [] }), 'ancla_sin_decidir');
  chk('T06', 'F01 0/5: «ancla_sin_decidir» manda a revisar las reglas, no a votar', hall.length === 3 && hall.every(h => /reglas|rules/i.test(h.txt) && !/Tu turno|Your turn/i.test(h.txt)), JSON.stringify(hall.map(h => h.txt)));
  chk('T06', 'F01 0/5: la acción del hallazgo ya no es «votar» (un prerrequisito accionable: aceptar acuerdos)', hall.length === 3 && hall.every(h => h.accion !== 'votar'), `accion=${hall.map(h => h.accion)} (hoy el botón sigue diciendo «Votar» aunque las reglas estén pendientes)`);
  const hall5 = rev(E({ acuerdos: a5, slots: f01.slots.slice(0, 1), candidatas: f01.candidatas.slice(0, 2), yo: 'osv', votos_enviados: [] }), 'ancla_sin_decidir');
  chk('T06', 'F01 con 5/5: sí invita a votar (el bloqueo se levanta)', hall5.length === 1 && hall5[0].accion === 'votar' && !/reglas|rules/i.test(hall5[0].txt), JSON.stringify(hall5.map(h => h.txt)));
  chk('T06', 'existe una función pura que diga si se puede votar (acuerdos + envío) para que Day, Eat y To do usen lo mismo', exportsCon(/puedeVotar|votoHabilitado|votosBloqueados|bloqueaVoto/i).length > 0 || /\bpuedeVotar\b/.test(APP), 'no existe una función que calcule si el voto está habilitado: cada pantalla repite reglasVotoAceptadas por su cuenta');
  chk('T06', 'enviar un voto con 0/5 acuerdos está bloqueado en la lógica pura (puedeEnviarVoto considera acuerdos)', R.puedeEnviarVoto.length >= 5 || (() => { try { return R.puedeEnviarVoto([{ slot_id: 's', rol: 'osv', valor: 'si' }], [], 's', 'osv', a0) === false; } catch { return false; } })(), 'puedeEnviarVoto(votos, enviados, slot, yo) no recibe los acuerdos: con 0/5 devuelve true si hay un voto; el bloqueo depende de la pantalla y del servidor');
}

// ================= T13 · alojamiento parcial, editar, eliminar =================
{
  const noches = h => h.map(x => x.d).sort((a, b) => a - b);
  const vacio = rev(E(), 'noche_sin_hotel');
  chk('T13', 'F01 sin hoteles: las 15 noches (3 a 17) son obligación pendiente', vacio.length === 15 && noches(vacio)[0] === 3 && noches(vacio)[14] === 17, `n=${vacio.length}`);
  const hot = (desde, hasta, extra = {}) => ({ id: 'hx', ciudad: 'Roma', nombre: 'Hotel de prueba', desde, hasta, ...extra });
  const par = rev(E({ hoteles: [hot(3, 6)] }), 'noche_sin_hotel');
  chk('T13', 'hotel parcial Roma 3→6 cubre 3 noches exactas (3,4,5); la noche 6 queda sin cubrir (salida exclusiva)', par.length === 12 && !noches(par).includes(5) && noches(par)[0] === 6, `n=${par.length} primeras=${noches(par).slice(0, 3)}`);
  const ed = rev(E({ hoteles: [hot(3, 7)] }), 'noche_sin_hotel');
  chk('T13', 'editar el hotel a 3→7: la noche 6 pasa a cubierta (11 pendientes)', ed.length === 11 && noches(ed)[0] === 7, `n=${ed.length}`);
  const el = rev(E({ hoteles: [hot(3, 7, { borrado: '2026-12-10' })] }), 'noche_sin_hotel');
  chk('T13', 'eliminar el hotel: las 15 noches vuelven a ser pendientes', el.length === 15, `n=${el.length}`);
  const otra = rev(E({ hoteles: [hot(3, 7, { ciudad: 'Napoles', nombre: 'Hotel de otra base' })] }), 'noche_sin_hotel');
  chk('T13', 'un hotel de Nápoles no cubre noches de Roma (cobertura por base, no solo por fecha)', otra.length === 15, `n=${otra.length}: revisar() solo compara fechas, no la ciudad del hotel`);
  const completo = rev(E({ hoteles: [hot(3, 7), hot(7, 10, { id: 'h2', ciudad: 'Napoles' }), hot(10, 14, { id: 'h3', ciudad: 'Florencia' }), hot(14, 16, { id: 'h4', ciudad: 'Siena' }), hot(16, 18, { id: 'h5', ciudad: 'Venecia' })] }), 'noche_sin_hotel');
  chk('T13', 'cinco hoteles que suman 15 noches: ninguna noche pendiente', completo.length === 0, `n=${completo.length}`);
  // [árbitro] Con cobertura por base (S01.1) un hotel solo cubre las noches de SU ciudad: el fixture usa Roma 3→7 y Nápoles 6→10, que se enciman en la noche 6 (fecha),
  // pero esa noche es de Roma. Cubiertas: Roma 3,4,5,6 + Nápoles 7,8,9 = 7 noches, la noche 6 no se cuenta dos veces: 8 pendientes (mismo número que antes).
  const doble = rev(E({ hoteles: [hot(3, 7), hot(6, 10, { id: 'h2', ciudad: 'Napoles' })] }), 'noche_sin_hotel');
  chk('T13', 'dos hoteles que se enciman (Roma 3→7, Nápoles 6→10) no cubren noches de más ni restan: 7 noches cubiertas, 8 pendientes', doble.length === 8, `n=${doble.length}`);
  // [árbitro] Misma idea dentro de una base: dos hoteles de Roma que se enciman (3→6 y 5→8) solo cubren las noches de Roma (3 a 6); la noche 7 es de Nápoles y el segundo hotel no la cubre.
  const mismaBase = rev(E({ hoteles: [hot(3, 6), hot(5, 8, { id: 'h2' })] }), 'noche_sin_hotel');
  chk('T13', 'dos hoteles de Roma que se enciman (3→6 y 5→8): cubren las noches 3 a 6 y no se salen a Nápoles (11 pendientes, la primera la 7)', mismaBase.length === 11 && noches(mismaBase)[0] === 7, `n=${mismaBase.length} primera=${noches(mismaBase)[0]}`);
  chk('T13', 'hoteles.rangoNoches/estanciaCiudad: Nápoles empieza la noche 7 y sale el 10', JSON.stringify(H.estanciaCiudad(f01.ciudades, 'Napoles', 1, 18)) === '{"desde":7,"hasta":10}', JSON.stringify(H.estanciaCiudad(f01.ciudades, 'Napoles', 1, 18)));
  const nochesBase = { Roma: 4, Napoles: 3, Florencia: 4, Siena: 2, Venecia: 2 };
  chk('T13', 'F01 cinco bases con 4, 3, 4, 2 y 2 noches (15)', Object.entries(nochesBase).every(([c, n]) => { const r = H.estanciaCiudad(f01.ciudades, c, 1, 18); return r && r.hasta - r.desde === n; }), '');
  const fns = exportsCon(/cobertura|nochesCubiertas|obligacion|coberturaNoches/i);
  chk('T13', 'existe una función que calcule la cobertura de noches por base (S01.1: cobertura parcial por noche)', fns.length > 0, 'no existe una función que calcule la cobertura de noches por base; Stays, Trip y To do la derivan cada uno por su lado (revisar(), la tarjeta de Viaje y el aviso de Stays)');
}

// ================= T14 · traslados =================
{
  const sinT = R.tramosViaje(d => f01.ciudades[d], []);
  chk('T14', 'F01 sin boletos ni traslados: 4 transiciones obligatorias (días 7, 10, 14 y 16)', sinT.length === 4 && JSON.stringify(sinT.map(t => t.d)) === JSON.stringify(TRANSICIONES.map(t => t.d)), JSON.stringify(sinT.map(t => t.d)));
  const falta = rev(E(), 'traslado_falta');
  chk('T14', 'F01: «traslado_falta» sale 4 veces aunque no haya registros', falta.length === 4, `n=${falta.length}`);
  const t7 = { id: 't7', d: 7, de: 'Roma', a: 'Napoles', sale: '10:00', boleto: null, compra_antes: '2032-03-01' };
  const sb = rev(E({ traslados: [t7] }));
  chk('T14', 'traslado registrado sin boleto: 1 «sin boleto» y 3 «falta» (las 4 obligaciones siguen)', sb.filter(h => h.regla === 'traslado_sin_boleto').length === 1 && sb.filter(h => h.regla === 'traslado_falta').length === 3, JSON.stringify(sb.map(h => h.regla)));
  const conB = rev(E({ traslados: [{ ...t7, boleto: 'R9-TKT' }] }));
  chk('T14', 'con boleto: ya no hay «sin boleto» para el día 7 (quedan 3 por planear)', conB.filter(h => h.regla === 'traslado_sin_boleto').length === 0 && conB.filter(h => h.regla === 'traslado_falta').length === 3, '');
  const canc = rev(E({ traslados: [{ ...t7, boleto: 'R9-TKT', borrado: '2026-12-10' }] }), 'traslado_falta');
  chk('T14', 'cancelar/quitar el traslado reactiva la obligación (vuelven las 4)', canc.length === 4, `n=${canc.length}`);
  const sinFecha = (() => { try { return rev(E({ traslados: [{ id: 'tx', d: null, de: 'Roma', a: 'Napoles', boleto: null }] })); } catch (e) { return e; } })();
  chk('T14', 'traslado con fecha vacía no rompe la revisión ni cubre una transición', Array.isArray(sinFecha) && sinFecha.filter(h => h.regla === 'traslado_falta').length === 4, String(sinFecha?.message || sinFecha?.length));
  const noct = { id: 'tn', d: 7, de: 'Roma', a: 'Napoles', sale: '23:10', llega: '06:20', boleto: 'X' };
  const rn = (() => { try { return rev(E({ traslados: [noct] })); } catch (e) { return e; } })();
  chk('T14', 'tren nocturno (sale 23:10, llega 06:20): no produce choques ni «llega tarde» falsos', Array.isArray(rn) && !rn.some(h => ['choque_horario', 'llega_tarde'].includes(h.regla)), JSON.stringify(rn?.map?.(h => h.regla) || String(rn)));
  chk('T14', 'el modelo permite expresar una llegada al día siguiente (campo de día de llegada o aviso «nocturno»)', /llega_d\b|dia_llegada|llegaDia|nocturn|overnight/i.test(APP + Object.keys(R).join()), 'no hay campo ni etiqueta para un traslado nocturno: llega < sale se descarta sin avisar (revisar() exige llega > sale)');
  const neg = G_consol([{ id: 'tn', d: 7, de: 'Roma', a: 'Napoles', costo_eur: -50 }]);
  chk('T14', 'precio negativo en un traslado no entra al total (se trata como sin costo)', neg.estimado.traslados.bruto === 0 && neg.estimado.traslados.sinCosto === 1, JSON.stringify(neg.estimado.traslados));
  const post = rev(E({ traslados: [{ ...t7, compra_antes: '2032-06-30' }] }));
  chk('T14', 'fecha límite de compra posterior al viaje (30 jun): se señala como dato inválido', post.some(h => /limite|invalid|despues|after/i.test(h.regla + ' ' + h.txt) && /2032-06|30 de junio|June 30/i.test(h.txt + h.regla)), `reglas=${post.map(h => h.regla)} (revisar() la trata como una fecha límite normal)`);
}
function G_consol(traslados) { return Gc.consolidado({ pagos: [], hoteles: [], traslados, plan: [], presupuesto: null, tc: null }); }

// ================= T16 · tarea duplicada vs obligación real; Bienal 16/17 =================
{
  const f3 = F03(), tarea = f3.tareas[0], plan = f3.plan;
  const tareaDia = { ...tarea, txt: 'Comprar boletos de la Bienal, lun 17' };
  const act = R.actividadDeTarea(tareaDia, plan), esc = R.diaEscritoEnTarea(tareaDia.txt);
  chk('T16', 'la tarea «Bienal, lun 17» se vincula de forma inequívoca con la actividad Bienal del plan', act?.id === 'r9-bienal', `act=${act?.id}`);
  chk('T16', 'se detecta la discrepancia: la tarea dice 17 y el plan tiene la Bienal el 16', esc === 17 && act?.d === 16, `tarea=${esc} plan=${act?.d}`);
  const antes = JSON.stringify(plan);
  const e = E({ plan, tareas: [tareaDia] }), h = rev(e);
  chk('T16', 'revisar no corrige en silencio ninguno de los dos lados (plan y tarea intactos)', JSON.stringify(plan) === antes && tareaDia.txt.endsWith('lun 17') && plan.find(p => p.id === 'r9-bienal').d === 16, '');
  // [árbitro] «Una obligación = una fila»: la app pasa {plan} a contarFalta. Plan S01.3: «vincular tareas cuando la identidad sea inequívoca; si no, mostrar posible discrepancia y requerir decisión».
  // Identidad inequívoca = la misma actividad del plan y la misma fecha: esa tarea se cuenta una vez (en el aviso). La Bienal 16/17 NO es inequívoca: no se fusiona en silencio, queda «posible» para decidir.
  const ag = h.filter(x => x.regla === 'entrada_sin_reserva');
  const tareaMisma = { ...tareaDia, txt: 'Comprar boletos de la Bienal, lun 16', fecha: '2032-05-16' };
  chk('T16', 'una obligación = una fila: la entrada de la Bienal sin reservar y su tarea manual con la misma actividad y fecha se cuentan una vez (contarFalta con {plan}, como la app)', (() => { const c = R.contarFalta([...ag], [tareaMisma], { plan }); return ag.length >= 1 && c.total === ag.length && c.unidas === 1; })(), JSON.stringify(R.contarFalta([...ag], [tareaMisma], { plan })));
  chk('T16', 'Bienal 16/17: la tarea que dice 17 frente al plan 16 NO se fusiona en silencio: queda como posible repetido para que la persona decida', (() => { const c = R.contarFalta([...ag], [{ ...tareaDia, fecha: '2032-05-17' }], { plan }); return c.unidas === 0 && c.posibles === 1; })(), JSON.stringify(R.contarFalta([...ag], [{ ...tareaDia, fecha: '2032-05-17' }], { plan })));
  chk('T16', 'sin {plan} (llamada vieja) la tarea no se une, y una tarea que no nombra la Bienal tampoco se une aunque haya {plan}', (() => { const a = R.contarFalta([...ag], [tareaMisma]); const b = R.contarFalta([...ag], [{ ...tareaMisma, id: 'otra', txt: 'Comprar pilas' }], { plan }); return a.total === ag.length + 1 && b.total === ag.length + 1; })(), '');
  // [árbitro] La regla de discrepancia vive en la lógica compartida web/reservas_logica.js (sentidosFecha, la usa Trip/To do/Day desde app.js): ofrece las DOS salidas, sin decidir.
  const RL = await import(join(WEB, 'reservas_logica.js')).catch(() => null), sf = RL?.sentidosFecha?.(tareaDia, plan, R.DIAS);
  chk('T16', 'existe una regla de discrepancia tarea-plan con las dos salidas (sentidosFecha): editar la tarea al 16 o mover la Bienal al 17, sin decidir por la persona', !!sf && sf.actividad?.id === 'r9-bienal' && sf.fechaPlan === '2032-05-16' && sf.editarTarea?.id === tareaDia.id && sf.moverPlan?.id === 'r9-bienal' && sf.moverPlan?.d === 17 && JSON.stringify(plan) === antes, JSON.stringify(sf) || 'web/reservas_logica.js no existe o no exporta sentidosFecha');
  chk('T16', 'sin discrepancia no hay salidas que ofrecer (tarea al 16 = plan 16)', !!RL?.sentidosFecha && RL.sentidosFecha({ ...tareaDia, txt: 'Comprar boletos de la Bienal, lun 16' }, plan, R.DIAS) === null, '');
  const mann = rev(E({ plan: f3.plan.filter(p => p.id.startsWith('r9-mann')) }), 'mismo_lugar');
  chk('T16', 'F03 MANN duplicado probable (08-may 09:30 y 10:00): una sola alerta «mismo lugar»', mann.length === 1, `n=${mann.length}`);
}

// ================= T20 · coincidencia, empate, cero coincidencias, veto total =================
{
  const slot = { id: 's', d: 4, momento: 'cena', ancla: true, estado: 'abierto' }, cs = ['a', 'b', 'c'].map(l => ({ slot_id: 's', lugar_id: l }));
  const v = (rol, lugar_id, valor) => ({ slot_id: 's', rol, lugar_id, valor });
  const r1 = R.resultado(slot, cs, [v('osv', 'a', 'si'), v('lau', 'a', 'si')], 'lau');
  chk('T20', 'una coincidencia mutua: elegida', r1.tipo === 'elegida' && r1.lugar_id === 'a', JSON.stringify(r1));
  const r2 = R.resultado(slot, cs, [v('osv', 'a', 'si'), v('lau', 'a', 'si'), v('osv', 'b', 'si'), v('lau', 'b', 'si')], 'lau');
  chk('T20', 'dos coincidencias mutuas: empate entre ellas con el turno vigente (lau)', r2.tipo === 'empate' && r2.opciones.sort().join() === 'a,b' && r2.decide === 'lau', JSON.stringify(r2));
  const r3 = R.resultado(slot, cs, [v('osv', 'a', 'si'), v('lau', 'b', 'si')], 'lau');
  chk('T20', 'cero coincidencias (cada uno quiere uno distinto): no se elige ninguna', r3.tipo !== 'elegida', JSON.stringify(r3));
  chk('T20', 'cero coincidencias: estado «sin decisión», no «empate» (plan §5 S03: sin coincidencia → sin decisión)', ['sin_decision', 'sin_coincidencia', 'ninguna'].includes(r3.tipo), `tipo=${r3.tipo}: la regla 4 de resultado() la trata como empate entre a y b (interpretación del plan: ver ENTREGA)`);
  const r4 = R.resultado(slot, cs, [v('osv', 'a', 'veto'), v('lau', 'b', 'veto'), v('osv', 'c', 'veto')], 'lau');
  chk('T20', 'veto total (todas descartadas por alguien): «ninguna», sin lugar elegido', r4.tipo === 'ninguna', JSON.stringify(r4));
  const r5 = R.resultado(slot, cs, [v('osv', 'a', 'si'), v('lau', 'a', 'veto'), v('lau', 'b', 'si'), v('osv', 'b', 'si')], 'lau');
  chk('T20', 'un ✕ de cualquiera gana sobre el ♥ del otro: «a» queda fuera y «b» se elige', r5.tipo === 'elegida' && r5.lugar_id === 'b', JSON.stringify(r5));
  // Exhaustivo: nunca se selecciona una opción vetada, en ninguna combinación de votos de dos personas sobre tres lugares.
  const valores = [null, 'si', 'veto'], viol = [];
  for (const a of valores) for (const b of valores) for (const c of valores) for (const x of valores) for (const y of valores) for (const z of valores) {
    const votos = [['osv', 'a', a], ['osv', 'b', b], ['osv', 'c', c], ['lau', 'a', x], ['lau', 'b', y], ['lau', 'c', z]].filter(t => t[2]).map(t => v(...t));
    const veto = new Set(votos.filter(q => q.valor === 'veto').map(q => q.lugar_id)), r = R.resultado(slot, cs, votos, 'osv');
    const elegidos = r.tipo === 'elegida' ? [r.lugar_id] : r.tipo === 'empate' ? r.opciones : [];
    if (elegidos.some(l => veto.has(l))) viol.push(JSON.stringify(votos));
  }
  chk('T20', 'exhaustivo (729 combinaciones): nunca se elige ni se empata una opción vetada', viol.length === 0, viol.slice(0, 2).join(' | '));
  chk('T20', 'sin votos: «sin_votos», nunca elegida', R.resultado(slot, cs, [], 'lau').tipo === 'sin_votos', '');
}

// ================= T21 · aceptación/versión/revocación, primer turno, empate cancelado =================
{
  // [árbitro · DECISIÓN EXTERNA] Quién elige primero en el primer empate lo deciden los dos viajeros: el código ya no lo fija a favor de nadie. Sin acuerdo → null (sin decisión);
  // con el primer turno acordado por los dos → ese turno. Nunca 'lau' por defecto.
  chk('T21', 'sin decisiones previas y sin primer turno acordado, nadie decide el empate (null): el código no fija quién elige primero', R.turnoEmpate([]) === null && R.turnoEmpate([], null) === null, String(R.turnoEmpate([])));
  chk('T21', 'con el primer turno acordado por los dos, ese turno decide (lau o osv): lo que acuerden', R.turnoEmpate([], 'lau') === 'lau' && R.turnoEmpate([], 'osv') === 'osv', `${R.turnoEmpate([], 'lau')}/${R.turnoEmpate([], 'osv')}`);
  const dec = F06_empate();
  chk('T21', 'la última decisión fue de osv: el siguiente empate lo decide lau', R.turnoEmpate(dec) === 'lau', R.turnoEmpate(dec));
  chk('T21', 'repetir el cálculo (reintento) no alterna otra vez: mismo resultado', R.turnoEmpate(dec) === R.turnoEmpate(dec) && R.turnoEmpate([...dec]) === R.turnoEmpate(dec), '');
  const cancelado = dec.map(s => s.id === 's2' ? { ...s, decidido_por: null, decidido_en: null, estado: 'abierto' } : s);
  chk('T21', 'empate cancelado (la última decisión se anula): vuelve a decidir quien no decidió la anterior', R.turnoEmpate(cancelado) === 'osv', R.turnoEmpate(cancelado));
  const reintento = [...dec, { ...dec[1], id: 's2b', decidido_en: dec[1].decidido_en }];
  chk('T21', 'una fila repetida de la misma decisión (retry) no voltea el turno', R.turnoEmpate(reintento) === R.turnoEmpate(dec), `turno=${R.turnoEmpate(reintento)}`);
  chk('T21', 'turno del empate no depende de «editado»: reservar un slot decidido no lo cambia', R.turnoEmpate(dec.map(s => ({ ...s, editado: '2026-12-09T00:00:00Z' }))) === 'lau', '');
  chk('T21', 'tras revocar un acuerdo ya no hay decisiones nuevas (reglasVotoAceptadas=false)', R.reglasVotoAceptadas(F06(5).map(a => a.id === 'empate' ? { ...a, osv: false } : a)) === false, '');
  chk('T21', 'la vigencia del acuerdo ata a la versión (version/hash): aceptar la v1 no vale para el texto v2', R.reglasVotoAceptadas(F06(5).map(a => ({ ...a, version: 2, acepta_version: 1 }))) === false, 'reglasVotoAceptadas solo mira osv/lau en true; ignora cualquier versión (el invalidar por texto lo hace un disparador en la base: ver prueba_r9_base_local.py)');
}

// ================= T22 · voto privado hasta que ambos envían =================
{
  const slot = { id: 's', d: 4, momento: 'cena', ancla: true, estado: 'abierto' }, cs = [{ slot_id: 's', lugar_id: 'a' }, { slot_id: 's', lugar_id: 'b' }];
  const votos = [{ slot_id: 's', rol: 'osv', lugar_id: 'a', valor: 'si' }, { slot_id: 's', rol: 'lau', lugar_id: 'a', valor: 'si' }];
  const ver = (yo, env) => R.votosVisibles(votos, 's', yo, env).filter(x => x.rol !== yo).length;
  chk('T22', 'voto privado: sin que yo envíe, el voto del otro no se ve', ver('osv', []) === 0 && ver('lau', []) === 0, '');
  chk('T22', 'voto privado: yo envié y el otro no, sigue sellado', ver('osv', [{ slot_id: 's', rol: 'osv' }]) === 0, '');
  chk('T22', 'voto privado: con los dos envíos se ven los dos', ver('osv', [{ slot_id: 's', rol: 'osv' }, { slot_id: 's', rol: 'lau' }]) === 1, '');
  chk('T22', 'resultado sellado: antes de los dos envíos el resultado es «esperando», no la decisión', R.resultadoSellado(slot, cs, votos, 'lau', 'osv', [{ slot_id: 's', rol: 'osv' }]).tipo === 'esperando', JSON.stringify(R.resultadoSellado(slot, cs, votos, 'lau', 'osv', [{ slot_id: 's', rol: 'osv' }])));
  chk('T22', 'edición previa: puedo cambiar mi voto solo antes de enviarlo', R.puedeCambiarVoto([], 's', 'osv') === true && R.puedeCambiarVoto([{ slot_id: 's', rol: 'osv' }], 's', 'osv') === false, '');
  chk('T22', 'no se envía dos veces (idempotencia local del envío)', R.puedeEnviarVoto(votos, [{ slot_id: 's', rol: 'osv' }], 's', 'osv') === false && R.puedeEnviarVoto(votos, [], 's', 'osv') === true, '');
  chk('T22', 'no se puede enviar sin haber votado', R.puedeEnviarVoto([], [], 's', 'osv') === false, '');
  // Simultaneidad: el orden en que llegan los votos y los envíos no cambia la decisión.
  const orden1 = R.resultado(slot, cs, votos, 'lau'), orden2 = R.resultado(slot, cs, [...votos].reverse(), 'lau');
  chk('T22', 'simultaneidad: el mismo conjunto de votos en otro orden da la misma decisión', JSON.stringify(orden1) === JSON.stringify(orden2), '');
  chk('T22', 'voto duplicado (retry/offline) de la misma persona y lugar no cambia el resultado', JSON.stringify(R.resultado(slot, cs, [...votos, ...votos], 'lau')) === JSON.stringify(orden1), '');
  const r2 = [{ ...slot, ronda: 2 }];
  chk('T22', 'una ronda nueva descarta los votos de la anterior (no saltar candados)', R.deRondaVigente([{ slot_id: 's', rol: 'osv', ronda: 1 }, { slot_id: 's', rol: 'osv', ronda: 2 }], r2).length === 1, '');
  chk('T22', 'una comida ancla por día: la cena es la ancla si ninguna otra del día lo es; desayuno y comida no piden voto', R.esAncla({ d: 4, momento: 'cena' }, [{ d: 4, momento: 'comida' }]) === true && R.esAncla({ d: 4, momento: 'comida' }, [{ d: 4, momento: 'comida' }, { d: 4, momento: 'cena' }]) === false, '');
  chk('T22', 'una sola comida ancla por día: existe un validador que reporte dos anclas el mismo día', R.esAncla({ d: 4, momento: 'comida', ancla: true }, [{ d: 4, momento: 'comida', ancla: true }, { d: 4, momento: 'cena', ancla: true }]) === true && exportsCon(/anclaUnica|validarAnclas/i).length > 0, 'dos anclas el mismo día son las dos «ancla»: no existe un validador de una ancla por día');
}

// ================= T23 · conflicto solo entre participantes comunes =================
{
  const f3 = F03();
  const ch = rev(E({ plan: f3.separadas }), 'choque_horario');
  chk('T23', 'dos cenas individuales simultáneas (Teo 20:00, Mia 20:30) NO chocan', !ch.some(h => /Cena de Teo/.test(h.txt) && /Cena de Mia/.test(h.txt)), JSON.stringify(ch.map(h => h.txt)));
  chk('T23', 'actividad compartida (12:00-13:30) y café de Teo (12:30): sí chocan, para Teo', ch.some(h => /Paseo compartido/.test(h.txt) && /Café de Teo/.test(h.txt) && /Teo/.test(h.txt)), JSON.stringify(ch.map(h => h.txt)));
  const bor = rev(E({ plan: f3.plan.filter(p => ['r9-bor', 'r9-qa'].includes(p.id)) }), 'choque_horario');
  chk('T23', 'F03 Borghese 17:00-19:00 y QA 18:10-18:40 (ambos) se enciman: un choque', bor.length === 1 && /Borghese/.test(bor[0].txt) && /QA/.test(bor[0].txt), JSON.stringify(bor.map(h => h.txt)));
  // [árbitro · T07] La marca de fila de prueba es origen/fuente = 'prueba' (no una columna nueva): la fila de QA se ve y queda en el historial, pero no entra en ninguna revisión ni conteo.
  const qaMarcada = f3.plan.filter(p => ['r9-bor', 'r9-qa'].includes(p.id)).map(p => p.id === 'r9-qa' ? { ...p, origen: 'prueba' } : p);
  const borM = rev(E({ plan: qaMarcada }), 'choque_horario');
  chk('T07', 'la fila de QA marcada origen=\'prueba\' no produce choque con Borghese ni entra en la revisión real (la misma sin marca sí choca)', typeof R.esPrueba === 'function' && R.esPrueba(qaMarcada[1]) === true && R.esPrueba(f3.plan.find(p => p.id === 'r9-qa')) === false && borM.length === 0 && bor.length === 1, `esPrueba=${typeof R.esPrueba} choques_marcada=${borM.length} choques_sin_marca=${bor.length}`);
  const fco = rev(E({ plan: f3.plan.filter(p => ['r9-fco', 'r9-enc'].includes(p.id)) }));
  const m = fco.find(h => ['llega_tarde', 'colchon_vuelo'].includes(h.regla));
  chk('T23', 'F03 Mia aterriza 10:20 y el encuentro es a las 11:00: alerta de margen (40 min contra 75-90)', !!m && /40/.test(m.txt), JSON.stringify(fco.map(h => [h.regla, h.txt])));
  chk('T23', 'F03 el margen es una alerta (ámbar), no un choque de horario', !fco.some(h => h.regla === 'choque_horario'), JSON.stringify(fco.map(h => h.regla)));
  const libre = rev(E({ plan: [{ id: 'l1', d: 4, h: '09:00', quien: 'osv', txt: 'Mañana de Teo', dur_min: 60 }, { id: 'l2', d: 4, h: '18:00', quien: 'ambos', txt: 'Aperitivo juntos', dur_min: 60 }] }));
  chk('T23', 'mucho tiempo libre entre dos actividades no es un problema (sin choque ni «llega tarde»)', !libre.some(h => ['choque_horario', 'llega_tarde', 'reencuentro'].includes(h.regla)), JSON.stringify(libre.map(h => h.regla)));
  const reen = rev(E({ plan: [{ id: 'r1', d: 4, h: '16:30', quien: 'lau', txt: 'Museo de Mia', dur_min: 90 }, { id: 'r2', d: 4, h: '17:30', quien: 'ambos', txt: 'Encuentro en la plaza', dur_min: 30 }] }));
  chk('T23', 'lo de uno que termina después del encuentro conjunto sí avisa (reencuentro/llega tarde)', reen.some(h => ['reencuentro', 'llega_tarde'].includes(h.regla)), JSON.stringify(reen.map(h => h.regla)));
  chk('T23', 'el asistente calcula choques solo entre participantes comunes (agente/logica.js choquesDelDia)', await (async () => { const L = await import(join(WEB, '..', 'supabase/functions/agente/logica.js')); const acts = L.actividadesDelDia(f3.separadas, 4); const c = L.choquesDelDia(acts); return !c.some(([a, b]) => a.quien !== 'ambos' && b.quien !== 'ambos' && a.quien !== b.quien); })(), 'choquesDelDia compara actividades de personas distintas: el asistente reporta un conflicto que la interfaz no');
}

// ================= T24 · ruta sin coordenadas, estimada y real; demora +10/20/30 =================
{
  const plan = [{ id: 'a', d: 4, h: '17:00', dur_min: 60, quien: 'osv', txt: 'Museo A' }, { id: 'b', d: 4, h: '19:00', dur_min: 60, quien: 'ambos', txt: 'Aperitivo' }];
  const mk = traslado => M.contextoDesdePlan({ p: plan[0], plan, yo: 'osv', otro: 'lau', nombre: x => x, coords: x => ({ lat: 41.9 + (x.id === 'a' ? 0 : 0.005), lng: 12.47 }), traslado, ciudad: 'Roma' });
  const sinPunto = M.contextoDesdePlan({ p: plan[0], plan, yo: 'osv', otro: 'lau', nombre: x => x, coords: () => null, traslado: () => null, ciudad: 'Roma' }), sin = sinPunto, est = mk(() => ({ min: 20, fuente: 'estimado', km: 1.2 })), real = mk(() => ({ min: 18, fuente: 'ruta', km: 1.4 }));
  const rs = M.evaluar(sin, { osv: 20 });
  chk('T24', 'sin ruta ni coordenadas: resultado indeterminado, sin margen inventado', rs.resultado === 'indeterminado' && rs.compromisos.every(c => c.margen_conjunto === null), JSON.stringify(rs.compromisos.map(c => [c.estado, c.margen_conjunto])));
  chk('T24', 'sin ruta: se nombra la causa (falta el tramo, motivo «desconocido»)', rs.faltan.some(f => /^tramo:/.test(f.campo) && f.motivo === 'desconocido'), JSON.stringify(rs.faltan));
  const re = M.evaluar(est), rr = M.evaluar(real);
  const c = x => x.compromisos[0];
  const llegada = (r, quien = 'osv') => c(r).por_actor[quien].llegada, margenDe = (r, quien = 'osv') => c(r).por_actor[quien].margen;
  chk('T24', 'ruta estimada: se etiqueta como estimación (no hora exacta) y la llegada es un rango, no un punto', re.hora_exacta === false && llegada(re).lo < llegada(re).hi && c(re).estado === 'estimado', JSON.stringify({ exacta: re.hora_exacta, ll: llegada(re), est: c(re).estado }));
  chk('T24', 'ruta real: hora exacta y llegada puntual', rr.hora_exacta === true && llegada(rr).lo === llegada(rr).hi, JSON.stringify({ exacta: rr.hora_exacta, ll: llegada(rr) }));
  chk('T24', 'la estimación se rotula con su procedencia (recta) y la ruta real como verificada', re.procedencia?.actores?.osv === 'recta' && rr.procedencia?.actores?.osv === 'verificada', JSON.stringify([re.procedencia, rr.procedencia]));
  const m = n => margenDe(M.evaluar(real, { osv: n })).min;
  chk('T24', 'demora +10/+20/+30 de quien llega: su margen baja exactamente 10 minutos por cada 10 (sin saltos)', m(0) - m(10) === 10 && m(10) - m(20) === 10 && m(20) - m(30) === 10, `margenes de Teo=${[0, 10, 20, 30].map(m)}`);
  chk('T24', 'la demora de uno no cambia la llegada del otro', llegada(M.evaluar(real, { osv: 30 }), 'lau').lo === llegada(rr, 'lau').lo, '');
  const quien = M.evaluar(real, { osv: 30 });
  chk('T24', 'con +30 el compromiso «agrava» solo si de verdad empeora el margen conjunto', c(quien).agrava === (c(quien).efecto_incremental.min < 0), JSON.stringify({ ag: c(quien).agrava, e: c(quien).efecto_incremental }));
  chk('T24', 'demora tan grande que rebasa el límite: estado «rebasa» y no «cabe»', c(M.evaluar(real, { osv: 90 })).estado === 'rebasa', c(M.evaluar(real, { osv: 90 })).estado);
  // Simular no cambia el plan: ni el contexto ni el plan ni la firma.
  const antesPlan = JSON.stringify(plan), antesCtx = JSON.stringify(real), f0 = M.firma(real);
  for (const n of [10, 20, 30]) M.evaluar(real, { osv: n });
  chk('T24', 'simular +10/+20/+30 no cambia el plan ni el contexto (simulador puro)', JSON.stringify(plan) === antesPlan && JSON.stringify(real) === antesCtx && M.firma(real) === f0, '');
  const frozen = (o => { const f = x => { if (x && typeof x === 'object' && !Object.isFrozen(x)) { Object.freeze(x); Object.values(x).forEach(f); } return x; }; return f(o); })(JSON.parse(JSON.stringify(real)));
  chk('T24', 'el simulador funciona sobre datos congelados (no muta nada)', (() => { try { M.evaluar(frozen, { osv: 30 }); return true; } catch { return false; } })(), '');
  const ses = M.crearSesion(real), cambiado = { ...real, encuentro: { ...real.encuentro, h: { d: 4, h: '19:30' } } };
  chk('T24', 'si el compromiso cambia con la simulación abierta, la simulación vieja se invalida', M.reevaluar(ses, cambiado).obsoleta === true && M.reevaluar(ses, real).obsoleta === false, '');
  const neg = M.evaluar(real, { osv: -30 }), cn = neg.compromisos?.[0];
  chk('T24', 'una demora negativa no adelanta la llegada (se rechaza o se ignora)', !cn || llegada(neg).lo >= llegada(rr).lo, `llegada con -30: ${cn ? JSON.stringify(llegada(neg)) : 'rechazada'}, base ${JSON.stringify(llegada(rr))}`);
}
fin();
