// Sección plegada «¿Y si me quedo un rato más?» del detalle de una actividad individual del Día.
// Todo en memoria: ni escribe al itinerario, ni reserva, ni comparte ubicación, ni avisa, ni toca el almacenamiento.
// La lógica vive en motor/margen.js (pura); aquí solo se pinta, con los botones de minutos del reencuentro (MINUTOS).
import { tr } from './reglas.js';
import { MINUTOS } from './reencuentro_ui.js';
import { evaluar, firma, formatoInstante, instante, SUPUESTOS } from './motor/margen.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hm = m => formatoInstante(m)?.h ?? '';
const conDia = (m, ref) => { const f = formatoInstante(m), r = formatoInstante(ref); return f && r && f.d !== r.d ? `${f.h} ${tr('(next day)', '(día siguiente)')}` : hm(m); };
const mas = n => n > 0 ? `+${n}` : `${n}`; // el menos de un margen negativo ya viene en el número

const FALTA = f => {
  const [k, id] = String(f.campo).split(':');
  const q = { ambigua: tr('is ambiguous', 'es ambigua'), invalido: tr('is not valid', 'no es válido'), ausente: tr('is missing', 'falta') }[f.motivo] || tr('is missing', 'falta');
  const sujeto = {
    participantes: tr('the two people are not clearly identified', 'no están identificadas las dos personas sin ambigüedad'),
    compromiso: tr('there is no agreed meet-up and no booking after this activity in the plan', 'no hay un encuentro acordado ni una reserva posterior marcada en el plan para esta actividad'),
    colchon: tr('the agreed buffer', 'el colchón acordado'), encuentro_tolerancia: tr('the agreed tolerance', 'la tolerancia acordada'),
    encuentro_hora: tr('the meet-up time', 'la hora del encuentro'), reserva_hora: tr('the booking time', 'la hora de la reserva'),
    reserva_tramo: tr('the travel time to the booking', 'el tiempo de traslado a la reserva'),
    llegada: tr(`the arrival time of ${id}`, `la hora de llegada de ${id}`), llegada_min: tr(`the earliest arrival of ${id}`, `la llegada más temprana de ${id}`), llegada_max: tr(`the latest arrival of ${id}`, `la llegada más tardía de ${id}`),
    listo: tr(`when ${id} is free to leave`, `a qué hora ${id} queda libre para salir`), servicio_salidas: tr(`the departure times of the service for ${id}`, `los horarios del servicio de ${id}`),
    servicio_duracion: tr(`the duration of the service for ${id}`, `la duración del servicio de ${id}`),
  }[k];
  if (f.motivo === 'sin_servicio') return tr(`there is no later service for ${id}`, `no hay un servicio posterior para ${id}`);
  if (f.motivo === 'no_se_traslada') return tr(`I don't know whether a delay carries over to the arrival of ${id}`, `no sé si una demora se traslada a la llegada de ${id}`);
  if (f.motivo === 'persona_desconocida') return tr('the delay belongs to someone who is not in this plan', 'la demora es de alguien que no está en este plan');
  if (k === 'compromiso' || k === 'participantes') return sujeto;
  return sujeto ? `${sujeto} ${q}` : `${f.campo} ${q}`;
};
const PROC = {
  verificada: () => tr('Based on verified times.', 'Basado en tiempos verificados.'),
  guardada: () => tr('Based on saved data.', 'Basado en datos guardados.'),
  recta: () => tr('Based on a straight-line estimate, not a route.', 'Basado en una estimación en línea recta, no en una ruta.'),
};

/** Texto de salida: [{ k, texto }] con k = compromiso | resultado | margen | motivo | previo | individual | alternativa | procedencia. */
export function textoMargen(res) {
  const L = [], put = (k, texto) => L.push({ k, texto });
  const cs = [...res.compromisos].sort((a, b) => (a.id === res.principal ? -1 : 0) - (b.id === res.principal ? -1 : 0));
  if (!cs.length) { put('resultado', tr("I can't tell which commitment this affects.", 'No puedo decir qué compromiso afecta.')); res.faltan.forEach(f => put('motivo', FALTA(f).replace(/^./, c => c.toUpperCase()) + '.')); return L; }
  const nombreDe = (c, id) => c.por_actor?.[id]?.nombre ?? id;
  for (const c of cs) {
    const h = c.hora != null ? conDia(c.hora, c.hora) : '', nm = c.nombre ? ` «${c.nombre}»` : '';
    const cab = c.id === 'reserva' ? tr(`Booking${nm} at ${h}`, `Reserva${nm} de las ${h}`) : tr(`Meet-up at ${h}`, `Encuentro de las ${h}`);
    put('compromiso', `${tr('Commitment', 'Compromiso')}: ${cab}${c.rotulo === 'sin_colchon' ? ' · ' + tr('no buffer defined', 'sin colchón definido') : c.rotulo === 'sin_tolerancia' ? ' · ' + tr('no tolerance defined', 'sin tolerancia definida') : ''}`);
    const m = c.margen_conjunto, tarde = m && Object.entries(c.por_actor).sort((a, b) => b[1].llegada.hi - a[1].llegada.hi)[0];
    if (c.estado === 'indeterminado') {
      put('resultado', tr(`${cab}: I can't tell whether it fits.`, `${cab}: no puedo decir si cabe.`));
      if (c.motivo === 'estimacion_recta') put('motivo', tr("Straight-line estimate: I can't give you an exact time. There is no route calculated between these places.", 'Estimación en línea recta: no puedo darte una hora exacta. No hay una ruta calculada entre estos lugares.'));
      else if (c.motivo === 'sin_ruta') put('motivo', tr("There is no route for this leg: I can't give you an exact time.", 'No hay ruta para este tramo: no puedo darte una hora exacta.'));
      else if (c.motivo === 'dato_vencido') put('motivo', tr('The saved data is out of date: I would need to refresh it.', 'El dato guardado ya no está vigente: habría que actualizarlo.'));
      (c.faltan || []).forEach(f => put('motivo', FALTA(f).replace(/^./, x => x.toUpperCase()) + '.'));
      continue;
    }
    if (c.estado === 'parcial') {
      const lect = { cabe: tr('fits', 'cabe'), rebasa: tr('exceeds', 'rebasa'), podria_afectar: tr('could be affected', 'podría afectar') }[c.lectura];
      put('resultado', tr(`${cab}: partial figure, ${c.rotulo === 'sin_colchon' ? 'no buffer defined' : 'no tolerance defined'}.`, `${cab}: cifra parcial, ${c.rotulo === 'sin_colchon' ? 'sin colchón definido' : 'sin tolerancia definida'}.`));
      put('margen', tr(`Up to the ${c.rotulo === 'sin_colchon' ? 'booking time minus travel' : 'meet-up time'} (${hm(c.limite)}): ${lect}, margin ${mas(m.min)} min.`, `Hasta ${c.rotulo === 'sin_colchon' ? 'la hora de la reserva menos el traslado' : 'la hora del encuentro'} (${hm(c.limite)}): ${lect}, margen ${mas(m.min)} min.`));
      (c.faltan || []).forEach(f => put('motivo', tr('Missing: ', 'Falta: ') + FALTA(f) + '.'));
      continue;
    }
    if (c.estado === 'cabe') {
      put('resultado', tr(`${cab} still fits.`, `${cab} aún cabe.`) + (c.justo ? ' ' + tr('Right at the limit.', 'Justo en el límite.') : ''));
      put('margen', c.justo ? tr('Margin: 0 min (right at the limit).', 'Margen: 0 min (justo en el límite).') : tr(`Margin: ${m.min} min.`, `Margen: ${m.min} min.`));
    } else if (c.estado === 'rebasa') {
      const n = -m.max, ult = -m.min; // con intervalo, el exceso va de n a ult
      const exc = c.intervalo ? tr(`between ${n} and ${ult} min`, `entre ${n} y ${ult} min`) : tr(`${n} min`, `${n} min`);
      if (c.id === 'encuentro') { put('resultado', tr(`${nombreDe(c, tarde[0])} would be ${exc} late to the meet-up at ${hm(c.hora)}.`, `${nombreDe(c, tarde[0])} llegaría ${exc} tarde al encuentro de las ${hm(c.hora)}.`)); }
      else put('resultado', tr(`${cab}: over the limit with its buffer by ${exc}.`, `${cab}: rebasa el límite con colchón por ${exc}.`));
      put('margen', c.intervalo ? tr(`Margin between ${mas(m.min)} and ${mas(m.max)} min.`, `Margen entre ${mas(m.min)} y ${mas(m.max)} min.`) : tr(`Margin: ${m.min} min.`, `Margen: ${m.min} min.`));
      if (c.id === 'reserva' && c.fisico) {
        const f = c.fisico, ll = conDia(f.llegada.hi, c.hora);
        if (c.tipo_rebasa === 'consume_colchon') put('motivo', tr(`It uses up the buffer, but you'd still arrive about ${ll}, ${f.margen.min ? f.margen.min + ' min before' : 'right at'} the booking${f.margen.min ? '' : ' time'}: the booking itself is not lost.`, `Consume el colchón, pero llegarían hacia las ${ll}, ${f.margen.min ? f.margen.min + ' min antes de la reserva' : 'justo a la hora de la reserva'}: la reserva no se pierde.`));
        else if (c.tipo_rebasa === 'pierde_reserva') put('motivo', tr(`They would arrive about ${ll}, ${-f.margen.max} min after the booking time.`, `Llegarían hacia las ${ll}, ${-f.margen.max} min después de la hora de la reserva.`));
        else put('motivo', tr('It could also make you late for the booking itself.', 'También podría hacerlos llegar tarde a la reserva misma.'));
      }
    } else if (c.estado === 'podria_afectar') {
      put('resultado', tr(`${cab}: it could be affected.`, `${cab}: podría afectar.`));
      put('margen', tr(`Margin between ${mas(m.min)} and ${mas(m.max)} min.`, `Margen entre ${mas(m.min)} y ${mas(m.max)} min.`));
      put('motivo', tr('The arrival is a range and it crosses the limit; I do not turn it into a probability.', 'La llegada es un rango y cruza el límite; no lo convierto en probabilidad.'));
    }
    if (c.conflicto_previo) {
      const q = c.conflicto_previo.culpables.map(id => nombreDe(c, id)).join(', ');
      put('previo', tr(`There was already ${c.conflicto_previo.exceso_min} min over the limit before this delay${q ? ` (${q})` : ''}.`, `Ya había ${c.conflicto_previo.exceso_min} min de exceso antes de esta demora${q ? ` (${q})` : ''}.`) + ' ' + (c.agrava ? tr(`This delay adds ${-c.efecto_incremental.min} more.`, `Esta demora suma ${-c.efecto_incremental.min} más.`) : tr('This delay does not make it worse.', 'Esta demora no lo agrava.')));
    }
    if (!c.intervalo && c.estado === 'cabe') for (const [id, a] of Object.entries(c.por_actor)) if (a.puede_quedarse_min != null) put('individual', tr(`${a.nombre}: up to ${a.puede_quedarse_min} more min.`, `${a.nombre}: hasta ${a.puede_quedarse_min} min más.`));
  }
  const pr = res.procedencia?.peor; if (pr && PROC[pr]) put('procedencia', PROC[pr]());
  (res.avisos || []).filter(a => a.codigo === 'compromiso_propio_antes').forEach(a => put('procedencia', tr(`Before the meet-up you also have: ${a.textos.join(', ')}. They are not counted here.`, `Antes del encuentro también tienes: ${a.textos.join(', ')}. Aquí no se cuentan.`)));
  (res.avisos || []).filter(a => a.codigo === 'tramo_acotado').forEach(a => put('procedencia', tr(`Only this stretch is evaluated; I'm not counting: ${a.textos.join(', ')}.`, `Solo evalúo este tramo; no cuento: ${a.textos.join(', ')}.`)));
  const alt = res.alternativa;
  if (alt?.hay_directo) {
    if (alt.verificada && alt.minutos_ganados != null) put('alternativa', tr(`Proposal, not applied: meet directly at the restaurant (${alt.minutos_ganados >= 0 ? alt.minutos_ganados + ' min more margin' : -alt.minutos_ganados + ' min less margin'}).`, `Propuesta, no se aplica: reunirse directo en el restaurante (${alt.minutos_ganados >= 0 ? alt.minutos_ganados + ' min más de margen' : -alt.minutos_ganados + ' min menos de margen'}).`));
    else put('alternativa', tr("Proposal, not applied: meeting directly at the restaurant is unverified (the direct trip of both is needed). I don't promise minutes saved.", 'Propuesta, no se aplica: reunirse directo en el restaurante queda sin verificar (hacen falta los dos recorridos directos). No prometo minutos ganados.'));
  }
  return L;
}


// ---- Veredicto en una frase sobre el ancla (estados A, B, C, D): hablar de EFECTO, no de permiso ----
const km = k => k == null ? '' : k < 1 ? `${Math.round(k * 100) * 10} m` : `${k.toFixed(1)} km`;
const TIPO_TXT = t => ({ reserva_comida: tr('the booking', 'la reserva'), encuentro: tr('the meet-up', 'el encuentro'), ancla_dura: tr('the fixed commitment', 'el compromiso fijo') })[t] || tr('the meet-up', 'el encuentro');
/**
 * res = evaluar(ctx, demoras, opts); ctx con encuentro (el ancla). Devuelve { est, lineas:[{k,texto,url?}], puente, tolerancia }.
 * est: sin_ancla | faltan | DD (sin punto en el mapa) | D (estimado) | A | B | C.
 * Los supuestos por omisión solo se escriben si el veredicto depende de ellos (B y C); el de la hora de la otra persona, siempre.
 */
// Por qué no hay nada que simular: se dice la causa, no solo «no hay».
function causaSinAncla(causa, otro) {
  const o = otro || tr('the other person', 'la otra persona');
  if (causa?.codigo === 'sin_hora') return tr('This activity has no time, so there is no margin to measure.', 'Esta actividad no tiene hora, así que no hay margen que medir.');
  if (causa?.codigo === 'solo_propio') return tr(`After this one, the next thing with a fixed time is «${causa.nombre}» at ${causa.h}, only yours. This simulation measures meet-ups with ${o}, so there is none to move.`, `Después de esta, lo siguiente con hora fija es «${causa.nombre}» a las ${causa.h}, solo tuyo. Esta simulación mide encuentros con ${o}, así que no hay uno que mover.`);
  // v51 (N2): «sin choques registrados» no es «sin consecuencias»: el trayecto de regreso al alojamiento (o a lo siguiente) no se mide aquí, y sin punto en el mapa ni siquiera se puede estimar.
  return tr(`No recorded clashes: after this there is no meet-up with ${o} and no booking of yours today. Travel impact unknown: ${causa?.sin_punto ? 'this activity has no map point, so the way back to where you are staying or to what comes next can\'t be estimated' : 'the way back to where you are staying or to what comes next is not measured here'}.`,
    `Sin choques registrados: después de esto no hay un encuentro con ${o} ni una reserva tuya hoy. Impacto de traslado desconocido: ${causa?.sin_punto ? 'esta actividad no tiene punto en el mapa, así que no se puede estimar el regreso al alojamiento ni el camino a lo siguiente' : 'aquí no se mide el regreso al alojamiento ni el camino a lo siguiente'}.`);
}
// Una sola regla de veredicto, sacada SOLO del rango de llegada de quien simula y de la hora límite que se muestra:
// margen (el extremo tardío cae antes del límite), justo (el límite cae dentro del rango), fuera (hasta el extremo temprano pasa).
export const clasificarRango = m => !m ? null : m.min >= 0 ? 'margen' : m.max < 0 ? 'fuera' : 'justo';
// Origen del tiempo de traslado, con las mismas palabras que la agenda del Día: ruta calculada o línea recta (y el modo va en el texto del tramo).
export const origenTramo = ruta => ruta ? tr('calculated route', 'ruta calculada') : tr('straight line', 'en línea recta');
const modoTxt = modo => modo === 'driving' ? tr('by taxi', 'en taxi') : tr('on foot', 'a pie');
const limiteTxt = c => {
  const W = c.tolerancia || 0, An = c.anticipacion || 0, H = hm(c.hora), extra = [W > 0 ? tr(`plus ${W} min of tolerance`, `más ${W} min de tolerancia`) : '', An > 0 ? tr(`minus ${An} min to be early`, `menos ${An} min para llegar antes`) : ''].filter(Boolean).join(' ');
  return extra ? tr(`Time limit: ${hm(c.limite)} (${H} ${extra}).`, `Hora límite: ${hm(c.limite)} (${H} ${extra}).`) : tr(`Time limit: ${hm(c.limite)}.`, `Hora límite: ${hm(c.limite)}.`);
};
// Frase del veredicto sobre el rango mostrado: cuántos minutos sobran, si depende del tráfico o del modo, o cuánto se pasa.
const restoTxt = (nivel, ll, m) => nivel === 'margen'
  ? (m.min === 0 ? tr(`Even at the latest arrival (${hm(ll.hi)}) you arrive right at the limit.`, `Aun con la llegada más tardía (${hm(ll.hi)}) llegas justo en el límite.`) : tr(`Even at the latest arrival (${hm(ll.hi)}) you have ${m.min} min to spare.`, `Aun con la llegada más tardía (${hm(ll.hi)}) te sobran ${m.min} min.`))
  : nivel === 'fuera' ? tr(`Even at the earliest arrival (${hm(ll.lo)}) you pass the limit by ${-m.max} min.`, `Aun con la llegada más temprana (${hm(ll.lo)}) pasas el límite por ${-m.max} min.`)
    : tr('The limit falls inside the range: it depends on traffic or on how you travel.', 'El límite cae dentro del rango: depende del tráfico o del modo de viaje.');
export function veredicto(res, ctx, o = {}) {
  const out = veredictoEncuentro(res, ctx, o), yo = ctx?.actores?.[0], r = res.compromisos.find(x => x.id === 'reserva');
  if (!yo || !r || out.est === 'sin_ancla' || !r.por_actor?.[yo.id]?.margen) return out;
  // Dos límites distintos (encuentro y reserva con su hora): cada uno con su hora y su veredicto, del mismo rango.
  const y = r.por_actor[yo.id], nivel = clasificarRango(y.margen), nm = r.nombre ? ` «${r.nombre}»` : '';
  const frase = { margen: tr('you arrive with margin', 'llegas con margen'), justo: tr('it is tight', 'queda justo'), fuera: tr('you do not make it', 'no llegas') }[nivel];
  out.lineas.push({ k: 'reserva', texto: tr(`Booking${nm} at ${hm(r.hora)}: ${frase}.`, `Reserva${nm} de las ${hm(r.hora)}: ${frase}.`) });
  out.lineas.push({ k: 'reserva', texto: (r.limite_hi !== r.limite ? tr(`Time limit: between ${hm(r.limite)} and ${hm(r.limite_hi)} (booking time minus travel and buffer).`, `Hora límite: entre ${hm(r.limite)} y ${hm(r.limite_hi)} (la hora de la reserva menos traslado y colchón).`) : tr(`Time limit: ${hm(r.limite)} (booking time minus travel and buffer).`, `Hora límite: ${hm(r.limite)} (la hora de la reserva menos traslado y colchón).`)) + ' ' + restoTxt(nivel, y.llegada, y.margen) });
  return out;
}
function veredictoEncuentro(res, ctx, { demoras = {} } = {}) {
  const L = [], put = (k, texto, extra = {}) => L.push({ k, texto, ...extra });
  const out = { est: null, lineas: L, puente: null, tolerancia: null };
  const yo = ctx?.actores?.[0], ot = ctx?.actores?.[1], c = res.compromisos.find(x => x.id === 'encuentro');
  // Los ids internos de las personas nunca llegan a la pantalla: se cambian por su nombre.
  const nom = t => t.replace(/\b(osv|lau)\b/g, m => ctx?.actores?.find(a => a.id === m)?.nombre ?? m);
  if (!c) { out.est = 'sin_ancla'; put('veredicto', causaSinAncla(ctx?.causa, ot?.nombre ?? ot?.id)); if (!ctx?.causa) res.faltan.forEach(f => put('motivo', nom(FALTA(f)).replace(/^./, x => x.toUpperCase()) + '.')); return out; }
  const ancla = c.nombre ? `«${c.nombre}»` : tr('the meet-up', 'el encuentro'), H = hm(c.hora), nOtro = ot.nombre ?? ot.id;
  const otroLinea = () => {
    // v51 (A4): si la otra persona aterriza ese día sin el margen de migración y equipaje, su llegada supuesta es un rango y se dice de dónde sale.
    if (ot.supuesto?.fuente === 'aterrizaje') {
      const S = ot.supuesto, lo = instante(ot.llegada.min), hi = instante(ot.llegada.max), dO2 = demoras[ot.id] || 0;
      const tarde = hi != null ? hi + dO2 - c.hora - (c.tolerancia || 0) : 0;
      if (tarde > 0) put('otro', tr(`By that assumption ${nOtro} would be up to ${tarde} min late; that does not depend on you.`, `Con ese supuesto ${nOtro} llegaría hasta ${tarde} min tarde; eso no depende de ti.`));
      put('otro', tr(`Assuming ${nOtro} arrives between ${hm(lo + dO2)} and ${hm(hi + dO2)}: ${nOtro} lands at ${S.h} and needs ${S.min} to ${S.max} min for passport control and baggage, so not at ${H} as the plan says.`, `Suponiendo que ${nOtro} llega entre las ${hm(lo + dO2)} y las ${hm(hi + dO2)}: aterriza a las ${S.h} y necesita de ${S.min} a ${S.max} min para migración y equipaje, así que no a las ${H} como dice el plan.`));
      return;
    }
    const dO = demoras[ot.id] || 0, b0 = c.por_actor?.[ot.id]?.llegada.lo ?? (instante(ot.llegada) !== null ? instante(ot.llegada) + dO : null); if (b0 === null) return;
    const ll = hm(b0), av = ot.supuesto?.fuente === 'aviso' ? ot.supuesto.min : null;
    const fuente = av != null ? tr(`according to their notice of +${av}`, `según su aviso de +${av}`) : tr('according to the plan', 'según el plan');
    const hiO = c.por_actor?.[ot.id]?.llegada.hi, tardeO = hiO != null && hiO > c.hora + (c.tolerancia || 0) ? hiO - c.hora - (c.tolerancia || 0) : 0;
    if (tardeO > 0) put('otro', tr(`By that assumption ${nOtro} would be ${tardeO} min late; that does not depend on you.`, `Con ese supuesto ${nOtro} llegaría ${tardeO} min tarde; eso no depende de ti.`));
    put('otro', tr(`Assuming ${nOtro} arrives at ${ll}, ${fuente}${dO ? ` and the +${dO} you are trying` : ''}.`, `Suponiendo que ${nOtro} llega a las ${ll}, ${fuente}${dO ? ` y el +${dO} que estás probando` : ''}.`));
  };
  if (c.estado === 'indeterminado') {
    const sinPunto = (c.faltan || res.faltan).some(f => f.motivo === 'desconocido');
    if (sinPunto) { out.est = 'DD'; const sp = (ctx.sin_punto || []).map(x => `«${x}»`).join(tr(' and ', ' y '));
    put('veredicto', sp ? tr(`I can't work it out: the map point of ${sp} is missing. Add it on the activity.`, `No puedo calcularlo: falta el punto en el mapa de ${sp}. Agrégalo en la actividad.`) : tr("I can't work it out: the map point is missing.", 'No puedo calcularlo: falta el punto en el mapa.')); otroLinea(); return out; }
    else { out.est = 'faltan'; put('veredicto', tr(`I can't tell whether you make ${ancla} (${H}).`, `No puedo decir si llegas a ${ancla} (${H}).`)); (c.faltan?.length ? c.faltan : res.faltan).forEach(f => put('motivo', nom(FALTA(f)).replace(/^./, x => x.toUpperCase()) + '.')); otroLinea(); }
    return out;
  }
  const yP = c.por_actor[yo.id], lleg = yP.llegada, Hn = c.hora - c.anticipacion, retraso = Math.max(1, lleg.hi - c.hora);
  // El veredicto sale del rango propio de quien simula contra la hora límite mostrada; la llegada supuesta de la otra persona no lo mueve.
  const nivelP = yP.margen_nominal.min >= 0 ? 'nominal' : yP.margen.min >= 0 ? 'tolerancia' : yP.margen.max < 0 ? 'fuera' : 'incierto';
  const rangoP = clasificarRango(yP.margen), dem = demoras[yo.id] || 0, W = c.tolerancia, sale = yP.sale != null ? hm(yP.sale) : null;
  const puente = () => { out.puente = { retraso, sugerido: [5, 10, 15].find(m => m >= retraso) ?? null, nombre: nOtro }; };
  const supTol = () => {
    const f = c.tolerancia_fuente, t = TIPO_TXT(c.tipo);
    if (c.tipo === 'ancla_dura' && W === 0 && f !== 'viajero') put('supuesto', tr('Fixed commitment: no tolerance.', 'Ancla fija: sin tolerancia.'));
    else put('supuesto', f === 'dato' ? tr(`${t[0].toUpperCase() + t.slice(1)} holds ${W} min, according to its data.`, `${t[0].toUpperCase() + t.slice(1)} aguanta ${W} min, según sus datos.`) : tr(`Assuming ${t} holds ${W} min${f === 'viajero' ? ' (your change)' : ''}.`, `Con el supuesto de que ${t} aguanta ${W} min${f === 'viajero' ? ' (cambio tuyo)' : ''}.`));
    if (c.anticipacion > 0 && c.tolerancia_fuente === 'omision') put('supuesto', tr(`Assuming you need to be there ${c.anticipacion} min early${c.tipo_incierto ? ' (I could not tell what kind of commitment it is, so I used the strictest)' : ''}.`, `Con el supuesto de llegar ${c.anticipacion} min antes${c.tipo_incierto ? ' (no pude saber qué tipo de compromiso es: usé el más estricto)' : ''}.`));
    out.tolerancia = { valor: W, opciones: [0, 5, 10, 15, 20] };
  };
  const quien = dem ? tr(`If you stay ${dem} min longer, you arrive at`, `Si te quedas ${dem} min más, llegas a las`) : sale ? tr(`Leaving at ${sale}, you arrive at`, `Saliendo a las ${sale}, llegas a las`) : tr('You arrive at', 'Llegas a las');
  if (c.estado === 'estimado') {
    out.est = 'D';
    const lect = nivelP === 'fuera' ? 'rebasa' : nivelP === 'incierto' ? 'podria_afectar' : 'cabe';
    put('veredicto', lect === 'cabe' ? tr(`It would fit to reach ${ancla} (${H}), going by a straight-line estimate.`, `Cabría llegar a ${ancla} (${H}), según un estimado en línea recta.`)
      : lect === 'rebasa' ? tr(`You would not reach ${ancla} (${H}), going by a straight-line estimate.`, `No alcanzarías ${ancla} (${H}), según un estimado en línea recta.`)
        : tr(`You might not reach ${ancla} (${H}); this is a straight-line estimate.`, `Podrías no alcanzar ${ancla} (${H}); es un estimado en línea recta.`));
    const k = yP.tramo?.km;
    put('detalle', tr(`Unreliable estimated time${k != null ? ` (about ${km(k)} in a straight line)` : ''}.`, `Hora estimada poco confiable${k != null ? ` (unos ${km(k)} en línea recta)` : ''}.`));
    put('detalle', tr(`You would arrive between ${hm(lleg.lo)} and ${hm(lleg.hi)}.`, `Llegarías entre las ${hm(lleg.lo)} y las ${hm(lleg.hi)}.`));
    if (yP.tramo?.min != null) put('detalle', tr(`Travel: ~${yP.tramo.min} min ${modoTxt(yP.tramo.modo)}, ${origenTramo(false)}.`, `Traslado: ~${yP.tramo.min} min ${modoTxt(yP.tramo.modo)}, ${origenTramo(false)}.`));
    put('detalle', `${limiteTxt(c)} ${restoTxt(rangoP, lleg, yP.margen)}`);
    if (ctx.ciudad === 'Venecia') put('detalle', tr('In Venice, bridges and canals can make it take much longer than a straight line suggests.', 'En Venecia, los puentes y canales pueden hacerlo tardar mucho más de lo que sugiere la línea recta.'));
    if (ctx.ruta_url) put('ruta', tr('See route on Google Maps', 'Ver ruta en Google Maps'), { url: ctx.ruta_url });
    if (lect !== 'cabe') puente();
    otroLinea(); return out;
  }
  if (yP.tramo?.fuente === 'ruta' && yP.tramo.colchon > 0) put('supuesto', tr(`Real route time plus ${yP.tramo.colchon} min of margin (+${yP.tramo.colchon} min, the greater of 10% or 2 min).`, `Tiempo de ruta real más ${yP.tramo.colchon} min de colchón (+${yP.tramo.colchon} min, lo mayor entre 10 % y 2 min).`));
  const tramoTxt = yP.tramo?.min != null ? (yP.tramo.fuente === 'ruta' ? ` (${tr('about', 'unos')} ${yP.tramo.min} min ${modoTxt(yP.tramo.modo)}, ${origenTramo(true)})` : ` (${yP.tramo.min} min ${yP.tramo.modo === 'walking' || yP.tramo.modo === 'driving' ? modoTxt(yP.tramo.modo) : tr('of travel', 'de traslado')})`) : '';
  if (nivelP === 'nominal') {
    out.est = 'A';
    put('veredicto', tr(`You get to ${ancla} (${H}) fine.`, `Llegas bien a ${ancla} (${H}).`));
    if (sale) put('detalle', tr(`Leaving at ${sale} you arrive with ${yP.margen_nominal.min} min to spare${tramoTxt}.`, `Saliendo a las ${sale} llegas con ${yP.margen_nominal.min} min de margen${tramoTxt}.`));
    put('efecto', tr(`This does not move your meet-up with ${nOtro}.`, `No mueve tu encuentro con ${nOtro}.`));
    otroLinea(); return out;
  }
  if (nivelP === 'tolerancia') {
    out.est = 'B'; const n = Math.max(0, lleg.hi - c.hora);
    put('veredicto', tr(`You get to ${ancla} (${H}) just in time.`, `Llegas justo a ${ancla} (${H}).`));
    put('detalle', `${sale ? tr(`Leaving at ${sale} you arrive at ${hm(lleg.hi)} (+${n} min).`, `Saliendo a las ${sale} llegas a las ${hm(lleg.hi)} (+${n} min).`) : tr(`You arrive at ${hm(lleg.hi)} (+${n} min).`, `Llegas a las ${hm(lleg.hi)} (+${n} min).`)}`);
    put('efecto', tr(`You make it, but ${n} min after the agreed time.`, `Llegas, pero ${n} min después de la hora que acordaron.`));
    supTol(); puente(); otroLinea(); return out;
  }
  out.est = 'C';
  put('veredicto', nivelP === 'incierto' ? tr(`You might not reach ${ancla} (${H}).`, `Podrías no alcanzar ${ancla} (${H}).`) : tr(`You do not reach ${ancla} (${H}).`, `No alcanzas ${ancla} (${H}).`));
  put('detalle', `${quien} ${hm(lleg.hi)}.${c.anticipacion > 0 ? ' ' + tr(`You need to be there ${c.anticipacion} min early (${hm(Hn)}).`, `Hay que estar ${c.anticipacion} min antes (${hm(Hn)}).`) : ''}`);
  put('detalle', `${limiteTxt(c)} ${restoTxt(rangoP, lleg, yP.margen)}`);
  put('efecto', tr('This moves the meet-up: it is worth letting them know.', 'Mueve el encuentro: conviene avisarle.'));
  supTol(); puente(); otroLinea(); return out;
}

// ---- interfaz: cajón plegado, solo lectura, dentro de la actividad del Día. Estado solo en memoria; nada se guarda ----
const EST = new Map();
const estado = id => { let s = EST.get(id); if (!s) { s = { abierto: false, opt: null, otro: 0, tol: null, firma: null, aviso: false }; EST.set(id, s); } return s; };
const OPCIONES = [10, 20, 30];
const selFoco = a => a?.dataset?.mg ? `[data-mg="${a.dataset.mg}"]${a.dataset.v ? `[data-v="${CSS.escape(a.dataset.v)}"]` : ''}` : a?.tagName === 'SUMMARY' ? 'summary' : null;

/** Foco actual dentro de un cajón (para devolverlo tras repintar el hilo). */
export function capturarFocoMargen() { const a = document.activeElement, c = a?.closest?.('.mg-sitio'); return c && selFoco(a) ? { id: c.dataset.mgId, sel: selFoco(a) } : null; }
export function restaurarFocoMargen(t) { if (t) document.querySelector(`.mg-sitio[data-mg-id="${CSS.escape(t.id)}"] ${t.sel}`)?.focus(); }

function pintar(cont, id, getCtx, op, sel) {
  const ctx = getCtx(), st = estado(id);
  if (!ctx) { cont.innerHTML = ''; return; }
  const f = firma(ctx);
  if (st.firma && st.firma !== f && st.abierto) st.aviso = true; // el compromiso cambió con el cajón abierto: se recalcula contra la versión vigente
  st.firma = f;
  const yo = ctx.actores[0], ot = ctx.actores[1];
  const demoras = {}; if (typeof st.opt === 'number') demoras[yo.id] = st.opt; if (st.otro) demoras[ot.id] = st.otro;
  const res = evaluar(ctx, demoras, { salirAhora: st.opt === 'ahora' ? yo.id : null, tolerancia: st.tol });
  const v = ctx.encuentro || ctx.causa ? veredicto(res, ctx, { demoras }) : { est: 'legado', lineas: textoMargen(res), puente: null, tolerancia: null };
  (ctx.advertencias || []).filter(x => x.codigo === 'margen_aterrizaje' && v.est !== 'legado').forEach(x => v.lineas.push({ k: 'supuesto', texto: tr(`After landing I count ${x.min} min for passport control and baggage (the app recommends ${x.min} to ${x.max}): you are ready from ${hm(instante(yo.listo))}.`, `Después de aterrizar cuento ${x.min} min de migración y equipaje (la app recomienda de ${x.min} a ${x.max}): quedas libre desde las ${hm(instante(yo.listo))}.`) }));
  (res.avisos || []).filter(x => x.codigo === 'compromiso_propio_antes' && v.est !== 'legado').forEach(x => v.lineas.push({ k: 'supuesto', texto: tr(`Before the meet-up you also have: ${x.textos.join(', ')}. They are not counted here.`, `Antes del encuentro también tienes: ${x.textos.join(', ')}. Aquí no se cuentan.`) }));
  const li = lineas => lineas.map(l => l.url ? `<p class="mg-${esc(l.k)}"><a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.texto)}</a></p>` : `<p class="mg-${esc(l.k)}">${esc(l.texto)}</p>`).join('');
  const aOtro = v.lineas.filter(l => l.k === 'otro'), aSup = v.lineas.filter(l => l.k === 'supuesto'), aMain = v.lineas.filter(l => l.k !== 'otro' && l.k !== 'supuesto');
  const nO = ot.nombre ?? ot.id;
  const opciones = `<div class="mg-opciones" role="group" aria-label="${esc(tr('Try without saving', 'Probar sin guardar'))}">${OPCIONES.map(m => `<button type="button" data-mg="opt" data-v="${m}" aria-pressed="${st.opt === m}">${tr(`+${m} min here`, `+${m} min aquí`)}</button>`).join('')}<button type="button" data-mg="opt" data-v="ahora" aria-pressed="${st.opt === 'ahora'}">${tr('Leave now', 'Salir ahora')}</button></div>`;
  const ajusteOtro = ctx.encuentro && v.est !== 'sin_ancla' ? `<div class="mg-ajuste" role="group" aria-label="${esc(tr(`If ${nO} says they are late`, `Si ${nO} avisa que llega tarde`))}">${[5, 10, 15].map(m => `<button type="button" data-mg="otro" data-v="${m}" aria-pressed="${st.otro === m}">${esc(tr(`${nO} said +${m}`, `${nO} avisó +${m}`))}</button>`).join('')}</div>` : '';
  const tolCtl = v.tolerancia ? `<div class="mg-tol" role="group" aria-label="${esc(tr('Change the assumed tolerance (only in this simulation)', 'Cambiar la tolerancia supuesta (solo en esta simulación)'))}">${v.tolerancia.opciones.map(m => `<button type="button" data-mg="tol" data-v="${m}" aria-pressed="${v.tolerancia.valor === m}">${m} min</button>`).join('')}</div>` : '';
  const puente = v.puente && op.puente ? (op.puente(ctx.encuentro?.id, null) ? `<div class="mg-puente"><p class="mg-pregunta">${esc(tr(`Do you want to let ${nO} know?`, `¿Quieres avisarle a ${nO}?`))}${v.puente.sugerido == null ? ' ' + esc(tr('The delay is over 15 min.', 'El retraso pasa de 15 min.')) : ''}</p><div class="mg-avisos" role="group" aria-label="${esc(tr('Running-late notice', 'Aviso de retraso'))}">${[5, 10, 15].map(m => `<button type="button" data-mg="aviso" data-v="${m}" class="${v.puente.sugerido === m ? 'sug' : ''}" aria-label="${esc(tr(`I'm ${m} min late: open the notice`, `Llego ${m} min tarde: abrir el aviso`))}${v.puente.sugerido === m ? ' · ' + esc(tr('suggested', 'sugerido')) : ''}">+${m}${v.puente.sugerido === m ? ' ✓' : ''}</button>`).join('')}</div></div>` : `<p class="mg-nota">${esc(tr('The notice opens in the Meet-up block on the day itself.', 'El aviso se abre en el bloque Reencuentro el mismo día.'))}</p>`) : '';
  cont.innerHTML = `<details class="mg"${st.abierto ? ' open' : ''}><summary class="mg-enlace">${tr('What if I take longer?', '¿Y si me tardo más?')}</summary>
<div class="mg-cuerpo"><p class="mg-nota">${tr('A simulation: it changes nothing in the plan, books nothing and notifies no one.', 'Es una simulación: no cambia nada del plan, no reserva y no avisa a nadie.')}</p>
${st.aviso ? `<p class="mg-aviso" role="status">${tr('The plan changed while you were looking. I recalculated with the current version.', 'El plan cambió mientras mirabas. Recalculé con la versión vigente.')}</p>` : ''}
${v.est === 'sin_ancla' ? '' : opciones}
<div class="mg-salida" data-est="${esc(v.est)}" role="status" aria-live="polite" aria-atomic="true">${li(aMain)}</div>
${aOtro.length ? `<div class="mg-otro">${li(aOtro)}${ajusteOtro}</div>` : ''}
${aSup.length ? `<div class="mg-sup">${li(aSup)}${tolCtl}</div>` : ''}
${puente}</div></details>`;
  if (sel) cont.querySelector(sel)?.focus();
}

/**
 * Monta el cajón en `cont`. getCtx() → contexto de motor/margen.js con los datos VIGENTES, o null (sin cajón).
 * op.puente(idAncla, min): con min = null dice si existe el bloque Reencuentro del ancla; con min abre su botón de aviso existente
 * (el único cambio de estado posible de toda la función es que el viajero toque ESE botón; aquí no se envía nada).
 */
export function montarMargen(cont, id, getCtx, op = {}) {
  id = String(id);
  cont._mg = { id, getCtx, op };
  if (!cont._mgOyentes) {
    cont._mgOyentes = true;
    cont.addEventListener('toggle', e => { if (!e.target.matches?.('details.mg')) return; const st = estado(cont._mg.id); st.abierto = e.target.open; if (!st.abierto) Object.assign(st, { opt: null, otro: 0, tol: null, aviso: false }); /* plegar descarta la simulación */ if (!st.abierto) { const conFoco = cont.contains(document.activeElement); pintar(cont, cont._mg.id, cont._mg.getCtx, cont._mg.op, conFoco ? 'summary' : null); } }, true);
    cont.addEventListener('click', e => {
      const b = e.target.closest?.('[data-mg]'); if (!b) return; const { id: i, getCtx: g, op: o } = cont._mg, st = estado(i), k = b.dataset.mg, v = b.dataset.v;
      st.aviso = false;
      if (k === 'opt') { const nv = v === 'ahora' ? 'ahora' : +v; st.opt = st.opt === nv ? null : nv; }
      else if (k === 'otro') st.otro = st.otro === +v ? 0 : +v;
      else if (k === 'tol') st.tol = +v;
      else if (k === 'aviso') { o.puente?.(g()?.encuentro?.id, +v); return; }
      pintar(cont, i, g, o, selFoco(b));
    });
  }
  pintar(cont, id, getCtx, op, null);
}
