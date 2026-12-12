// Road to 9.0 · paquete w_dia_comer (Day y Eat): B1, C4, B4, B3/C3, A7/C5, C6 (ancla) y C5 (pecera). Lógica pura.
// Correr: nice -n 15 node scripts/prueba_p9_w_dia_comer.mjs        (otra copia: R9_WEB=/ruta/web)
// Cada comprobación lleva el ID del plan; las que dependen de algo nuevo fallan contra la base v50 y pasan con este paquete.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const WEB = process.env.R9_WEB || join(dirname(fileURLToPath(import.meta.url)), '..', 'web');
const M = await import(join(WEB, 'motor/margen.js')), UI = await import(join(WEB, 'margen_ui.js')), R = await import(join(WEB, 'reglas.js'));
const RC = await import(join(WEB, 'recos.js')), C = await import(join(WEB, 'comer.js'));
const APP = readFileSync(join(WEB, 'app.js'), 'utf8');
let bien = 0, fallas = 0;
const chk = (id, nombre, cond, extra = '') => { if (cond) { bien++; console.log('  ✓', id, nombre); } else { fallas++; console.log('  ✗', id, nombre, '|', String(extra).slice(0, 400)); } };
const seguro = (id, nombre, f) => { try { const r = f(); chk(id, nombre, r === true || r?.ok === true, r?.extra ?? ''); } catch (e) { chk(id, nombre, false, 'excepción: ' + String(e?.message || e).slice(0, 250)); } };
R.configurarFechas({ inicio: '2032-05-03', fin: '2032-05-18' }); Object.assign(R.NOMBRES, { osv: 'Teo', lau: 'Mia' });
const D = 5, hm = (h) => M.instante({ d: D, h });
const congelar = o => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); Object.values(o).forEach(congelar); } return o; };
const yo = (listo, tramo) => ({ id: 'osv', nombre: 'Teo', modo: 'continuo', listo: { d: D, h: listo }, tramo });
const otra = (h = '17:00') => ({ id: 'lau', nombre: 'Mia', modo: 'continuo', llegada: { d: D, h }, fuente: 'plan', supuesto: { fuente: 'plan' } });
const ancla = (extra = {}) => ({ id: 'b', h: { d: D, h: '17:00' }, nombre: 'Galleria Borghese', tipo: 'ancla_dura', tolerancia: 0, tolerancia_fuente: 'omision', anticipacion: 15, ...extra });
const ctxB = (listo, tramo, enc = {}, extra = {}) => congelar({ ciudad: 'Roma', actores: [yo(listo, tramo), otra()], encuentro: ancla(enc), reserva: null, ...extra });
const V = (ctx, dem = {}) => UI.veredicto(M.evaluar(ctx, dem), ctx, { demoras: dem });
const todo = v => v.lineas.map(l => l.texto).join(' | ');
const idioma = i => R.setIdioma(i);

// ---------- B1 · el veredicto sale del rango y de la hora límite que se muestran ----------
idioma('es');
{
  // Caso de la auditoría: A termina 15:30, +30, encuentro 17:00 con entrada (límite 16:45). Llegada 16:20 a 16:41.
  const ctx = ctxB('15:30', { min: 25, fuente: 'estimado', km: 2, modo: 'walking' }), v = V(ctx, { osv: 30 }), t = todo(v);
  chk('B1', 'caso de la auditoría: llega entre 16:20 y 16:41 y NO dice que no llega', /entre las 16:20 y las 16:41/.test(t) && !/No alcanzar/.test(t) && /Cabría llegar/.test(t), t);
  chk('B1', 'caso de la auditoría: muestra la hora límite (16:45) y los minutos que sobran con el extremo tardío (4)', /Hora límite: 16:45/.test(t) && /te sobran 4 min/.test(t), t);
  // Inverso: sin la demora llega bien; con +30 el extremo temprano ya pasa el límite.
  const ctx2 = ctxB('16:00', { min: 30, fuente: 'dado', modo: 'walking' });
  const sin = V(ctx2), con = V(ctx2, { osv: 30 });
  chk('B1', 'inverso: sin demora llega bien (estado A)', sin.est === 'A' && /Llegas bien/.test(todo(sin)), todo(sin));
  chk('B1', 'inverso: con +30 no llega, con la hora límite y cuánto se pasa (15 min)', con.est === 'C' && /No alcanzas/.test(todo(con)) && /Hora límite: 16:45/.test(todo(con)) && /pasas el límite por 15 min/.test(todo(con)), todo(con));
  // Cruza justo el límite: el rango 16:24 a 16:48 contiene 16:45.
  const ctx3 = ctxB('15:30', { min: 30, fuente: 'estimado', km: 2.4, modo: 'walking' }), j = V(ctx3, { osv: 30 }), tj = todo(j);
  chk('B1', 'cruza justo: dice que el límite cae dentro del rango y que depende del tráfico o del modo', /Podrías no alcanzar/.test(tj) && /entre las 16:24 y las 16:48/.test(tj) && /depende del tráfico o del modo/.test(tj), tj);
  // Dos límites distintos: encuentro 17:00 con tolerancia y una reserva de las 17:30 con traslado y colchón.
  const dos = (listo) => congelar({ ciudad: 'Roma', actores: [yo(listo, { min: 10, fuente: 'dado', modo: 'walking' }), otra('17:00')],
    encuentro: { id: 'b', h: { d: D, h: '17:00' }, nombre: 'Café', tipo: 'encuentro', tolerancia: 15, tolerancia_fuente: 'omision', anticipacion: 0 },
    reserva: { R: { d: D, h: '17:30' }, nombre: 'Cena', T: { min: 20, fuente: 'dado' }, colchon: 10 } });
  const a = V(dos('16:40')), ta = todo(a), b = V(dos('17:05')), tb = todo(b);
  chk('B1', 'dos límites: el encuentro y la reserva se nombran cada uno con su hora y su veredicto (llega con margen en los dos)', /Café|encuentro/i.test(ta) && /Reserva «Cena» de las 17:30: llegas con margen/.test(ta) && /Hora límite: 17:00 \(la hora de la reserva menos traslado y colchón\)/.test(ta) && /te sobran 10 min/.test(ta), ta);
  chk('B1', 'dos límites distintos: llega al encuentro (justo) pero no a la reserva, y lo dice por separado', /Llegas justo|justo/.test(tb) && /Reserva «Cena» de las 17:30: no llegas/.test(tb) && !/No alcanzas/.test(tb), tb);
  // La llegada supuesta de la otra persona no mueve MI veredicto, pero si llegaría tarde se dice aparte.
  const tarde = V(ctxB('15:30', { min: 25, fuente: 'estimado', km: 2, modo: 'walking' }, {}, { actores: [yo('15:30', { min: 25, fuente: 'estimado', km: 2, modo: 'walking' }), { ...otra('17:30'), fuente: 'aviso', supuesto: { fuente: 'aviso', min: 30 } }] }), { osv: 30 });
  chk('B1', 'si la otra persona llega tarde por su aviso, el veredicto propio no cambia y se dice aparte que no depende de ti', /Cabría llegar/.test(todo(tarde)) && /no depende de ti/.test(todo(tarde)), todo(tarde));
  idioma('en'); const en = todo(V(ctx, { osv: 30 })); idioma('es');
  chk('B1', 'en inglés: mismo veredicto con la hora límite y los minutos que sobran, sin español', /Time limit: 16:45/.test(en) && /you have 4 min to spare/.test(en) && !/límite|sobran/.test(en), en);
}

// ---------- C4 · sin coordenadas y último bloque del día ----------
{
  const PLAN = [{ id: 'aer', d: 6, h: '11:00', quien: 'osv', txt: 'Llegada al aeropuerto', dur_min: 60 }, { id: 'c', d: 6, h: '16:30', quien: 'ambos', txt: 'Café en Navona', lat: 41.8992, lng: 12.4731 }, { id: 'bar', d: 6, h: '22:30', quien: 'osv', txt: 'Bar', dur_min: 60, lat: 41.9, lng: 12.5 }];
  const base_ = { plan: PLAN, yo: 'osv', otro: 'lau', nombre: x => (x === 'osv' ? 'Teo' : 'Mia'), coords: x => (x.lat ? [x.lat, x.lng] : null), traslado: () => ({ min: 10, fuente: 'estimado', km: 1, modo: 'walking' }), ciudad: 'Roma' };
  const sin = M.contextoDesdePlan({ ...base_, p: PLAN[0] }), vs = V(sin, { osv: 30 }), ts = todo(vs);
  chk('C4', 'sin punto en el mapa: dice en palabras que no puede calcularlo, qué falta y de qué actividad, sin hora inventada', vs.est === 'DD' && /No puedo calcularlo: falta el punto en el mapa de «Llegada al aeropuerto»/.test(ts) && !/\d{2}:\d{2}.*(llegas|llegarías)/.test(ts), ts);
  const ult = M.contextoDesdePlan({ ...base_, p: PLAN[2] }), vu = V(ult), tu = todo(vu);
  chk('C4', 'último bloque del día: una sola frase «no hay nada después que dependa de esto», sin motivos técnicos', vu.est === 'sin_ancla' && /Sin choques registrados/.test(tu) && /Impacto de traslado desconocido/.test(tu) /* v51 (N2): antes «No hay nada después que dependa de esto» */ && !/encuentro acordado ni una reserva posterior/.test(tu) && vu.lineas.length === 1, tu);
  const sinDur = M.contextoDesdePlan({ ...base_, p: { ...PLAN[0], lat: 41.9, lng: 12.4, dur_min: undefined } }), tsd = todo(V(sinDur));
  chk('C4', 'sin duración: no muestra el id interno de la persona («osv») sino su nombre', !/\bosv\b/.test(tsd) && /Teo/.test(tsd), tsd);
}

// ---------- B4 · el simulador dice modo y origen con las mismas palabras que la agenda ----------
{
  chk('B4', 'existe el origen compartido con la agenda (ruta calculada o línea recta) en margen_ui.js', typeof UI.origenTramo === 'function' && UI.origenTramo(true) === 'ruta calculada' && UI.origenTramo(false) === 'en línea recta', typeof UI.origenTramo);
  chk('B4', 'la agenda pone ese mismo origen junto a cada tramo y el simulador toma el tramo de la agenda (tramoEntre)', /class="tramo-origen">· \$\{origenTramo\(!!tramo\.ruta\)\}/.test(APP) && /const A = \{ lat: a\[0\], lng: a\[1\] \}, B = \{ lat: b\[0\], lng: b\[1\] \}, t = tramoEntre\(a, b, ciudad\)/.test(APP), '');
  const taxi = congelar({ ciudad: 'Roma', actores: [yo('15:00', { min: 8, fuente: 'estimado', km: 3, modo: 'driving' }), otra('17:00')], encuentro: ancla({ tipo: 'encuentro', tolerancia: 15, anticipacion: 0 }) }), t1 = todo(V(taxi));
  chk('B4', 'tramo en taxi: el simulador dice «~8 min en taxi, en línea recta» (modo y origen)', /Traslado: ~8 min en taxi, en línea recta/.test(t1), t1);
  const pie = congelar({ ciudad: 'Roma', actores: [yo('16:30', { min: 8, fuente: 'ruta', km: 0.6, modo: 'walking' }), otra('17:00')], encuentro: ancla({ tipo: 'encuentro', tolerancia: 15, anticipacion: 0 }) }), t2 = todo(V(pie));
  chk('B4', 'tramo con ruta calculada: dice «unos 8 min a pie, ruta calculada»', /unos 8 min a pie, ruta calculada/.test(t2), t2);
  idioma('en'); const t3 = todo(V(taxi)); idioma('es');
  chk('B4', 'en inglés: «~8 min by taxi, straight line»', /Travel: ~8 min by taxi, straight line/.test(t3), t3);
}

// ---------- B3 / C3 · una comida del plan resuelve solo el servicio que le toca ----------
{
  const s = x => (typeof R.servicioDeComida === 'function' ? R.servicioDeComida(x) : 'no existe');
  chk('B3', 'comida a las 13:00: solo almuerzo', s({ h: '13:00', txt: 'Trattoria' }) === 'comida', s({ h: '13:00' }));
  chk('B3', 'cena a las 20:30: solo cena (aunque la ventana del aperitivo también la toque)', s({ h: '20:30', txt: 'Armando al Pantheon' }) === 'cena', s({ h: '20:30' }));
  chk('B3', 'merienda a las 17:00: ni almuerzo ni cena (es aperitivo)', s({ h: '17:00', txt: 'Gelato' }) === 'aperitivo', s({ h: '17:00' }));
  chk('B3', 'dos comidas el mismo día: cada una en su servicio', s({ h: '13:15' }) === 'comida' && s({ h: '21:00' }) === 'cena', '');
  chk('B3', 'sin hora, la palabra del texto manda; sin nada, no se afirma ningún servicio', s({ txt: 'Cena en casa' }) === 'cena' && s({ txt: 'Visita' }) === null, '');
  chk('B3', 'Eat usa esa misma regla para emparejar el plan con el servicio (actividadEsComida)', /const sv = servicioDeComida\(p\);\n  if \(sv && VENTANA_COMIDA\[s\.momento\] && sv !== s\.momento\) return false;/.test(APP), '');
}

// ---------- A7 / C5 · el mismo sitio cargado dos veces ----------
{
  R.setIdioma('es');
  const f01 = { 3: 'Roma' }; const ciudades = {}; for (let d = 3; d <= 18; d++) ciudades[d] = 'Nápoles';
  const E = plan => ({ lugares: [], slots: [], candidatas: [], votos: [], hoteles: [], traslados: [], pagos: [], tareas: [], plan, acuerdos: [], ciudades });
  const rev = (plan, regla) => R.revisar(E(plan), new Date('2026-12-10T12:00:00Z')).filter(h => h.regla === regla);
  const A = { id: 'mann-a', d: 8, h: '09:30', quien: 'ambos', txt: 'Museo Arqueológico Nacional', dur_min: 150 }, B = { id: 'mann-b', d: 8, h: '10:00', quien: 'ambos', txt: 'Museo Archeologico Nazionale (MANN)', dur_min: 150 };
  const r = rev([A, B], 'mismo_lugar'), choque = rev([A, B], 'choque_horario');
  chk('A7', 'MANN con nombres distintos (es/it, sigla) y sin coordenadas: UN aviso «posible repetido» y ningún «se enciman»', r.length === 1 && /Posible repetido/.test(r[0].texto || r[0].txt || JSON.stringify(r[0])) && choque.length === 0, JSON.stringify([r.length, choque.length]));
  const cerca = rev([{ ...A, txt: 'Museo uno', lat: 40.8535, lng: 14.2505 }, { ...B, txt: 'Otra cosa distinta', lat: 40.85351, lng: 14.25051 }], 'mismo_lugar');
  chk('A7', 'mismas coordenadas (a menos de 25 m) con nombres distintos: posible repetido', cerca.length === 1, String(cerca.length));
  chk('A7', 'dos sitios distintos que se enciman siguen siendo «se enciman» (sin falsa fusión)', rev([{ ...A, txt: 'Museo del Prado' }, { ...B, txt: 'Basilica di Santa Maria' }], 'mismo_lugar').length === 0 && rev([{ ...A, txt: 'Museo del Prado' }, { ...B, txt: 'Basilica di Santa Maria' }], 'choque_horario').length === 1, '');
  const antes = JSON.stringify([A, B]); rev([A, B], 'mismo_lugar');
  chk('A7', 'nunca se fusiona ni se borra: el plan queda intacto tras revisar', JSON.stringify([A, B]) === antes, '');
  chk('A7', 'la acción de quitar una existe en el aviso con deshacer (borrarSuave y toast con deshacer)', /data-a="quitar-rep"/.test(APP) && /a === 'quitar-rep' && id\) \{[^}]*borrarSuave\('plan', id\); toast\([^;]*escribe\('plan', \{ id, borrado: null \}\)/.test(APP), '');
}

// ---------- C6 · recomendaciones de día: un bloque nocturno no es el ancla ----------
{
  const P = [{ nombre: 'Museo', lat: 41.90, lng: 12.46, h: '10:00' }, { nombre: 'Bar', lat: 41.8905, lng: 12.4705, h: '22:30' }];
  chk('C6', 'con una actividad de día, el bar de las 22:30 no ancla la recomendación aunque esté más cerca', RC.elegirAncla(41.8906, 12.4706, P, null, null)?.nombre === 'Museo', '');
  chk('C6', 'si solo hay bloques de noche y se conoce el hospedaje, ancla el hospedaje y no el bar', RC.elegirAncla(41.8906, 12.4706, [P[1]], { nombre: 'Hotel', lat: 41.88, lng: 12.47 }, null)?.nombre === 'Hotel', '');
  chk('C6', 'sin hospedaje ni nada de día, nada se inventa: queda el único punto que hay', RC.elegirAncla(41.8906, 12.4706, [P[1]], null, null)?.nombre === 'Bar', '');
}

// ---------- C5 · pecera: comprobado en carta, inferido o sin dato ----------
{
  const ev = (lugar_id, campo, valor) => ({ lugar_id, campo, valor, fragmento: 'x', fuente_url: 'https://e.it/' + lugar_id, verificado: '2026-12-01T00:00:00Z' });
  const LUG = ['a', 'b', 'c'].map(id => ({ id, nombre: 'Lugar ' + id, tipo: 'comida', ciudad: 'Roma', lat: 41.9, lng: 12.47 }));
  const EVS = [ev('a', 'plato_lau', { nombre: 'Gnocchi' }), ev('a', 'plato_osv', { nombre: 'Bistecca' }), ev('a', 'alerta:pecera', { valor: 'no', base: 'carta' }),
    ev('b', 'plato_lau', { nombre: 'Gnocchi' }), ev('b', 'plato_osv', { nombre: 'Bistecca' }), ev('b', 'alerta:pecera', { valor: 'no', base: 'inferido' }),
    ev('c', 'plato_lau', { nombre: 'Gnocchi' }), ev('c', 'plato_osv', { nombre: 'Bistecca' })];
  const html = i => { R.setIdioma(i); const r = C.opcionesComida({ lugares: LUG, evidencias: EVS, d: 3, ciudad: 'Roma' }); return C.comerHTML({ ...r, almuerzo: [...r.almuerzo], cena: [...r.cena] }, { nombres: { osv: 'Teo', lau: 'Mia' }, hoy: false }); };
  const es = html('es'), en = html('en'); R.setIdioma('es');
  chk('C5', 'un «no» solo inferido dice que nadie lo comprobó (carta ni local), en español', /Sin pecera: solo inferido \(nadie lo comprobó en la carta ni en el local\)/.test(es), es.slice(0, 200));
  chk('C5', 'lo mismo en inglés', /No seafood tank: only inferred \(nobody checked it in the menu or at the venue\)/.test(en), '');
  chk('C5', 'lo comprobado en carta se dice como carta y no como comprobado en el local', /Pecera: sin confirmar \(la carta no lista mariscos vivos\)/.test(es) && /Seafood tank: not confirmed \(the menu lists no live seafood\)/.test(en), '');
  chk('C5', 'sin dato dice «Sin dato» y no se cuenta como compatible', /Sin dato\. No se cuenta como compatible/.test(es), '');
  // Conteo del dato (solo lectura): carta, inferido y sin dato.
  const cnt = { carta: 0, inferido: 0, formato: 0, sin_dato: 0, otros: 0 };
  for (const f of ['norte', 'sur']) for (const x of JSON.parse(readFileSync(join(WEB, '..', 'datos', `comida_verificada_${f}.json`), 'utf8'))) { const p = x.pecera; if (!p || p.valor === 'desconocido') cnt.sin_dato++; else if (p.base === 'carta') cnt.carta++; else if (p.base === 'inferido') cnt.inferido++; else if (p.base === 'formato') cnt.formato++; else cnt.otros++; }
  console.log('  · pecera en datos/comida_verificada_{norte,sur}.json:', JSON.stringify(cnt));
  chk('C5', 'ningún «no» del dato se presenta como comprobado en el local (ninguno trae foto, reseña o llamada)', cnt.otros === 0, JSON.stringify(cnt));
}

console.log(`\n${bien} bien, ${fallas} fallas`);
process.exit(fallas ? 1 : 0);
