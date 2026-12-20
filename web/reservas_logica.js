// Lógica pura de Reservas y Documentos de viaje (Road to 9.0, paquete i_reservas_docs). Sin DOM: se prueba en Node.
// Una sola función dueña por regla: emparejar sede, estados de reserva, orden por plazo, índice de documentos, huérfanos, sentidos de fecha.
import { costoRealDePlan, actividadDeTarea, diaEscritoEnTarea, fechaIsoDia, mismoLugar, esPrueba, fijarDetectorSedes, entradasDetectadas, exigeEntrada } from './reglas.js';

const vivos = xs => (xs || []).filter(x => !x.borrado);
export const norm = t => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
export const httpsUrl = u => { try { const x = new URL(String(u ?? '').trim()); return x.protocol === 'https:' ? x.href : ''; } catch { return ''; } };

// Frases con las que el plan nombra cada sede de datos/entradas_oficial.json (por id). Es solo para emparejar: no agrega ningún dato turístico.
// Una frase tiene que aparecer completa y sola en el texto de la actividad.
export const ALIAS_SEDE = {
  panteon: ['panteon', 'pantheon'], colosseo: ['coliseo', 'colosseo', 'colosseum', 'foro romano', 'palatino', 'palatine hill', 'anfiteatro flavio', 'flavian amphitheatre', 'flavian amphitheater', 'roman forum', 'foro romano y palatino'], castel_sant_angelo: ['sant angelo', 'castel sant angelo', 'castillo sant angelo', 'mausoleo di adriano', 'mausoleo de adriano', 'hadrian s mausoleum', 'mausoleum of hadrian'],
  maxxi: ['maxxi', 'museo maxxi', 'arti del xxi secolo', 'museum of 21st century arts'], borghese: ['borghese'], vaticano: ['museos vaticanos', 'vaticano', 'vatican museums', 'capilla sixtina', 'sistine chapel', 'musei vaticani', 'cappella sistina', 'stanze di raffaello', 'raphael rooms', 'estancias de rafael', 'salas de rafael', 'raphael s rooms'],
  mann: ['mann'], sansevero: ['sansevero', 'cristo velado', 'veiled christ', 'cristo velato'], pompeya: ['pompeya', 'pompeii', 'pompei', 'scavi di pompei'],
  duomo_cupola: ['brunelleschi', 'cupola', 'cupula', 'duomo de florencia', 'duomo di firenze', 'santa maria del fiore', 'duomo y piazza della signoria', 'florence duomo'], uffizi: ['uffizi'],
  accademia: ['accademia', 'academia', 'david de miguel angel', 'michelangelo s david', 'david di michelangelo'], novecento: ['novecento'], pitti_boboli: ['pitti', 'boboli'], duomo_siena: ['duomo de siena', 'duomo di siena', 'siena duomo', 'siena cathedral', 'catedral de siena', 'cattedrale di siena', 'opa si'],
  biennale: ['bienal', 'biennale'], basilica_san_marco: ['basilica de san marcos', 'basilica san marco', 'basilica di san marco', 'san marcos', "st mark's basilica", 'st marks basilica', 'saint mark s basilica', 'basilica of san marco', 'pala d oro'],
  guggenheim: ['guggenheim'], palazzo_ducale: ["doge's palace", 'doges palace', 'doge s palace', 'palais des doges'], punta_dogana: ['punta della dogana', 'punta dogana'],
};
// [R9 vuelta 6a · R1] Emparejar por PALABRAS, no por frases. Cada sede define sus palabras núcleo como CONCEPTOS (un concepto agrupa sus sinónimos en es, en e it: museo/museum/musei).
// Un texto nombra la sede si contiene todos los conceptos de un conjunto, en cualquier orden, cerca unos de otros y en la misma cláusula (se ignoran artículos, preposiciones, tildes y mayúsculas).
// Cada palabra de 6 letras o más admite UNA errata de distancia 1 (sustitución, falta, sobra o transposición), comparando las palabras sin letras dobles («Ufizzi» = «Uffizi», «Colliseo» = «Coliseo»).
// Un conjunto con «@ciudad» es de nombre genérico (Duomo, Museo Arqueológico Nacional): además exige esa ciudad en el texto o que el día de la actividad caiga en ella (fijarSedes recibe cómo saber la ciudad de un día).
// Una sede sin conjunto propio toma el suyo del catálogo: las palabras distintivas de su nombre (`sede`), sin tipos de lugar ni palabras de relleno.
const CONCEPTOS = {
  museo: 'museo museos museum museums musei museu', arqueologico: 'arqueologico arqueologica arqueologia archaeological archaeology archeological archeologico archeologica archeologia', nacional: 'nacional national nazionale',
  napoles: 'napoles naples napoli', florencia: 'florencia florence firenze', siena: 'siena', venecia: 'venecia venice venezia', roma: 'roma rome', galeria: 'galeria galerias gallery galleries galleria',
  capilla: 'capilla chapel cappella', cupula: 'cupula dome cupola', catedral: 'catedral cathedral cattedrale duomo', palacio: 'palacio palace palazzo', castillo: 'castillo castle castel castello', basilica: 'basilica',
  san: 'san st saint santo', marcos: 'marcos marco mark marks', sant: 'sant', angelo: 'angelo', vaticano: 'vaticano vaticanos vatican vaticani', sixtina: 'sixtina sistine sistina', foro: 'foro forum', romano: 'romano roman',
  anfiteatro: 'anfiteatro amphitheatre amphitheater anfiteatro', flavio: 'flavio flavian flavia flavius', stanze: 'stanze estancias estancia salas sala rooms room stanza', raffaello: 'raffaello rafael raphael', mausoleo: 'mausoleo mausoleum', adriano: 'adriano hadrian hadrians', miguel: 'miguel michelangelo michelangelos',
  bienal: 'bienal biennale biennal', ducal: 'ducal ducale', doge: 'doge doges dogo dogos dogi', cristo: 'cristo christ', velado: 'velado veiled velato', academy: 'academy academia accademia', man: 'man', punta: 'punta', dogana: 'dogana', santa: 'santa', fiore: 'fiore', maria: 'maria',
};
for (const k of ['panteon pantheon', 'coliseo colosseum colosseo', 'pompeya pompeii pompei', 'uffizi', 'accademia academia', 'borghese', 'maxxi', 'mann', 'sansevero', 'novecento', 'pitti', 'boboli', 'guggenheim', 'brunelleschi', 'piccolomini']) CONCEPTOS[k.split(' ')[0]] = k;
const NUCLEOS = {
  panteon: [['panteon']], colosseo: [['coliseo'], ['foro', 'romano'], ['anfiteatro', 'flavio']], castel_sant_angelo: [['sant', 'angelo'], ['mausoleo', 'adriano']], maxxi: [['maxxi']], borghese: [['borghese']],
  vaticano: [['vaticano'], ['sixtina'], ['stanze', 'raffaello']], mann: [['mann'], ['man', 'napoles'], ['museo', 'arqueologico', 'napoles'], ['museo', 'arqueologico', 'nacional', '@napoles'], ['arqueologico', 'nacional', '@napoles']],
  sansevero: [['sansevero'], ['cristo', 'velado']], pompeya: [['pompeya']], duomo_cupola: [['cupula'], ['brunelleschi'], ['catedral', 'florencia'], ['santa', 'maria', 'fiore'], ['catedral', '@florencia']], uffizi: [['uffizi']],
  accademia: [['accademia'], ['galeria', 'academy'], ['david', 'miguel']], novecento: [['novecento']], pitti_boboli: [['pitti'], ['boboli']], duomo_siena: [['catedral', 'siena'], ['catedral', '@siena'], ['piccolomini']], biennale: [['bienal']],
  basilica_san_marco: [['basilica', 'marcos'], ['san', 'marcos']], guggenheim: [['guggenheim']], palazzo_ducale: [['palacio', 'ducal', '@venecia'], ['doge', 'palacio']], punta_dogana: [['punta', 'dogana']],
};
const RELLENO_SEDE = new Set(['de', 'del', 'di', 'da', 'la', 'el', 'los', 'las', 'y', 'e', 'and', 'the', 'of', 'en', 'in', 'complejo', 'pase', 'jardines', 'giardini', 'arsenale', 'coleccion', 'parque', 'museos', 'pass', 'collection']);
// Palabras de un nombre del catálogo → un conjunto (sin tipos de lugar ni relleno ni lo que va entre paréntesis).
const nucleoDelCatalogo = s => { const nombre = String(s?.sede ?? '').replace(/\([^)]*\)/g, ' '), ws = norm(nombre).split(' ').filter(w => w && !RELLENO_SEDE.has(w) && !TIPO_SEDE.has(w)); return ws.length ? [ws.slice(0, 2)] : []; };
const plega = w => w.replace(/(.)\1+/g, '$1');
const damerauUno = (a, b) => { if (a === b) return true; if (Math.abs(a.length - b.length) > 1) return false; let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2)); return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1); };
// ¿La palabra del texto es esa palabra del concepto? Igual, plural, o una errata (solo en palabras de 6 letras o más).
const esPalabra = (tok, w) => tok === w || (w.length >= 5 && (tok === w + 's' || tok + 's' === w)) || (w.length >= 6 && tok.length >= 5 && damerauUno(plega(tok), plega(w)));
const esConcepto = (tok, c) => (CONCEPTOS[c] || c).split(' ').some(w => esPalabra(tok, w));
// Otra ciudad nombrada en el texto («Duomo di Milano») descarta un nombre genérico: no es el de este viaje, aunque el día caiga en una ciudad del viaje.
const CIUDADES_VIAJE = ['napoles', 'florencia', 'siena', 'venecia', 'roma'];
const OTRAS_CIUDADES = new Set('milan milano madrid atenas athens orvieto pisa lucca bologna verona torino turin genova genoa parma ravenna padua padova asis assisi perugia barcelona paris londres london lisboa lisbon viena vienna berlin praga prague cagliari palermo catania bari lecce trieste bergamo cremona mantua mantova modena ferrara rimini urbino arezzo cortona viterbo tivoli sorrento amalfi positano salerno taranto reggio cuma bilbao york bruselas brussels amsterdam munich munchen zurich ginebra geneva budapest estambul istanbul'.split(' '));
let CIUDAD_DIA = null;
// Sin saber la ciudad del día (la app la pasa en fijarSedes), la ciudad del día es la de la sede de nombre genérico que el catálogo planea para ese día (dia_plan).
const ciudadDeSede = id => { const c = (NUCLEOS[id] || []).flat().find(x => x[0] === '@'); return c ? c.slice(1) : null; };
const ciudadPorCatalogo = (sedes, d) => { const s = (sedes || []).find(x => Number(x.dia_plan) === Number(d) && ciudadDeSede(x.id)); return s ? ciudadDeSede(s.id) : null; };
const ciudadCoincide = (toks, p, c, sedes) => !toks.some(w => OTRAS_CIUDADES.has(w) || CIUDADES_VIAJE.some(o => o !== c && esConcepto(w, o))) && (toks.some(w => esConcepto(w, c)) || (typeof CIUDAD_DIA === 'function' ? (() => { const x = CIUDAD_DIA(p.d); return x ? norm(x).split(' ').some(w => esConcepto(w, c)) : ciudadPorCatalogo(sedes, p.d) === c; })() : ciudadPorCatalogo(sedes, p.d) === c));
const textosDe = p => [p.txt, p.txt_en, p.lugar].map(x => String(x ?? '').trim()).filter(Boolean);
// R9 · vuelta5c (R1): la sede cuenta cuando es el NÚCLEO de la actividad, y eso se decide por ESTRUCTURA, no por frases enteras.
// El texto se parte en cláusulas (coma, dos puntos, guion, paréntesis, «y», «and», «luego»). Antes del nombre de la sede se buscan palabras de CLASES CERRADAS
// (comida, transporte, alojamiento, compras, foto, vista, encuentro o espera) y preposiciones de referencia pegadas al nombre («cerca de», «desde», «after», «davanti a»).
// Una palabra de esas clases hace de la sede una referencia, salvo que antes, en su misma cláusula, haya una palabra de visita («tour en bici al Coliseo»)
// o que una palabra de visita abra una cláusula nueva después de ella («Almuerzo y visita al Coliseo»). Lo que va después del nombre casi nunca cambia la clase.
// Ante la duda real (nada de lo anterior), cuenta: no detectar una visita real deja sin boleto; un falso positivo se quita con un toque.
const ARTICULOS = new Set(['el', 'la', 'los', 'las', 'lo', 'the', 'le', 'il', 'l', 'un', 'una', 'uno', 'lo', 'gli', 'i', 'a', 'an', 'al', 'del', 'dei', 'degli', 'delle', 'della', 'dello', 'dell', 'all', 'alla', 'allo', 'agli', 'ai', 'alle', 'sul', 'sulla']);
const clase = (...ls) => new Set(ls.join(' ').split(/\s+/).filter(Boolean));
const COMIDA = clase('cena cenar cenamos cenare comida comidas comer comemos almuerzo almorzar desayuno desayunar aperitivo aperitivi cafe cafes cafeteria bar dinner lunch breakfast brunch drinks drink cocktail cocktails cocteles restaurante restaurant pizzeria',
  'trattoria osteria ristorante merienda gelato gelateria helado heladeria tapas copas pranzo colazione spuntino snack pizza pizzas coffee wine vino cerveza cervezas beer birra enoteca panaderia bakery pasteleria buffet picnic eat eating mangiare');
const TRANSPORTE = clase('taxi taxis uber tren trenes treno train bus autobus metro metropolitana tram tranvia vuelo flight volo aeropuerto airport aeroporto traslado transfer shuttle ferry vaporetto coche car auto bici bike bicicleta scooter',
  'estacion station stazione parking estacionamiento aparcamiento llegada arrival arrivo salida departure partenza regreso return ritorno regresar volver getting');
// «Llegar a Pompeya en tren desde Nápoles» es un trayecto; «Llegar al Panteón a las 9 para la entrada» es una visita: la llegada solo es trayecto si trae un vehículo o un «desde una ciudad».
const LLEGADA = clase('llegar llegamos llegando llegada arrive arriving arrival arrivare arrivo');
const VEHICULO = clase('tren trenes treno train bus autobus metro tram taxi coche car auto vuelo flight volo ferry vaporetto shuttle bici bike scooter uber');
// Tareas administrativas (comprar, reservar, revisar…): la sede es el objeto del trámite, no una visita. Las formas de hecho («comprado», «già comprati») se leen aparte (TAREA_HECHA).
// [8a · R3b] También la forma de nombre del trámite («Compra de entradas…», «Acquisto biglietti…», «Ticket purchase for…»): es una tarea, no una visita.
const TRAMITE = clase('compra adquisicion adquirir acquisto purchase purchasing comprar compre compramos comprado compro buy buying bought comprare acquistare reservar reservo reservamos book booking prenotare revisar revisa verificar checar comprobar buscar check verify confirmar confirm pagar pay imprimir print descargar download tramitar conseguir sacar');
const ALOJAMIENTO = clase('hotel hoteles hostal hostel albergo pensione pension pensiones locanda posada bnb airbnb alojamiento hospedaje checkin checkout habitacion room apartamento apartment residence guesthouse');
const COMPRAS = clase('tienda tiendas shop shops store souvenir souvenirs compras shopping regalo regalos gift gifts negozio boutique mercado market mercato');
const FOTO = clase('foto fotos photo photos selfie selfies fotografia picture pictures');
const VISTA = clase('vista vistas view views');
const ENCUENTRO = clase('reunion reuniones incontro appuntamento encuentro meeting meet recoger pickup recojo quedar quedamos reunirnos espera esperar wait waiting drop libre free descanso rest relax siesta break pausa');
const NO_VISITA = new Set([...COMIDA, ...TRANSPORTE, ...ALOJAMIENTO, ...COMPRAS, ...FOTO, ...VISTA, ...ENCUENTRO, ...TRAMITE]);
// Boleto + participio de hecho: «Boletos del Coliseo comprados», «Entradas Uffizi ya resueltas», «Biglietti Pompei già comprati», «tickets booked». Es una tarea resuelta, no una visita.
const BOLETO = clase('boleto boletos entrada entradas ticket tickets biglietto biglietti ingresso ingressi pase pases pass passes');
const TAREA_HECHA = /^(?:comprad|resuelt|adquirid|conseguid|pagad|reservad|tramitad|comprat|acquistat|prenotat|risolt|pagat|bought|purchased|paid|booked|secured|sorted|resolved|done|listos?|hech[oa]s?)/;
// Tipos de lugar que forman parte del nombre oficial («galería Borghese», «museo Uffizi») y no cambian la clase.
const TIPO_SEDE = clase('museo museos musei museum museums galeria galleria gallery basilica catedral cattedrale cathedral palacio palazzo palace castillo castel castle parque parco park area zona');
// Calles, plazas y parques que llevan el nombre de la sede pero no son la sede.
const DIRECCION = clase('via viale villa piazza piazzale plaza largo ponte calle street avenida corso lungotevere');
// Preposiciones de referencia (lugar, tiempo, dirección): hacen de la sede un punto de referencia cuando van pegadas a su nombre.
const REF_PREPS = [['cerca', 'de'], ['cerca', 'a'], ['junto', 'a'], ['frente', 'a'], ['enfrente', 'de'], ['por', 'fuera', 'de'], ['fuera', 'de'], ['por', 'fuori'], ['fuori', 'da'], ['fuori'], ['esterno'], ['afuera', 'de'], ['alrededor', 'de'], ['alrededores', 'de'], ['camino', 'a'], ['rumbo', 'a'], ['hacia'],
  ['desde'], ['despues', 'de'], ['antes', 'de'], ['al', 'lado', 'de'], ['a', 'un', 'lado', 'de'], ['detras', 'de'], ['lejos', 'de'], ['near'], ['nearby'], ['by'], ['next', 'to'], ['outside'], ['outside', 'of'], ['around'], ['in', 'front', 'of'], ['close', 'to'], ['beside'], ['behind'],
  ['opposite'], ['across', 'from'], ['past'], ['passing'], ['pass', 'by'], ['walk', 'by'], ['pasar', 'por'], ['pasando', 'por'], ['pasar', 'frente', 'a'], ['passare', 'da'], ['passando', 'da'], ['esterna'], ['esterne'], ['esterni'], ['exterior', 'de'], ['exterior', 'del'], ['on', 'the', 'way', 'to'], ['walk', 'to'], ['from'], ['after'], ['before'], ['towards'], ['toward'], ['vicino'], ['davanti'], ['di', 'fronte', 'a'], ['fuori', 'da'], ['dopo'], ['prima', 'di'], ['verso'], ['lungo'], ['accanto', 'a'], ['dietro']];
// [R9 vuelta 7c · R3] Mirar o pasar por fuera: «caminata hasta el X» (la caminata llega a X, no entra), «mirar X desde la terraza del hotel» (la vista es desde otro lugar),
// y una institución homónima («Accademia di Belle Arti», «Academy of Fine Arts») que no es la sede del catálogo.
const CAMINA = clase('caminata caminar caminamos caminando walk walking camminata camminare passeggiata paseo pasear paseamos');
const HASTA = clase('hasta until till fino');
const MIRA = clase('mirar mirando miramos ver viendo admirar admirando look looking watch watching ammirare guardare vista vistas view views');
const DESDE = clase('desde from dal dalla dall dallo');
const LUGAR_VISTA = clase('terraza terrazas balcon balcones ventana ventanas azotea rooftop terrace balcony window roof habitacion room hotel puente bridge barco boat');
const HOMONIMO = /\b(?:belle arti|bellas artes|fine arts|santa cecilia|dei lincei|della crusca)\b/;
// Una ciudad que no es del viaje, nombrada pegada al nombre de la sede («Palazzo Ducale di Mantova», «Museo del Novecento Milano»), dice que es otra sede.
const ciudadAjena = (toks, i, fin) => {
  let ini = i; while (ini > 0 && toks[ini - 1] !== '|' && i - ini < 3) ini--;
  let fn = fin; while (fn < toks.length && toks[fn] !== '|' && fn - fin < 3) fn++;
  return toks.slice(ini, i).concat(toks.slice(fin, fn)).some(w => OTRAS_CIUDADES.has(w));
};
// Palabras de visita: abren una cláusula nueva de visita y por eso desactivan una palabra de otra clase que quedó atrás.
const ACCION = clase('visita visitas visitar visitando visit visits visiting entrada entradas tour tours recorrido recorrer subir subida subimos subiendo ver conocer ir entrar entrada ingresso visitare vedere salire climb climbing see seeing entry admission guided guiada guiado guidata',
  'excursion excursiones paseo pasear caminata explorar explore tour guia guide audioguia audioguide');
// [8a · R4b] «Cena y luego Uffizi», «Lunch, then Borghese», «Pranzo e poi Uffizi»: una palabra de secuencia cierra lo anterior; lo que sigue es otra actividad dentro del mismo texto.
const SECUENCIA = clase('luego then poi');
const CORTE = clase('y e and luego then despues ademas also plus o or pero but');
const DESPUES_EXTERIOR = [/^(da |dal |dall )?(fuori|esterno|esterna|esterni)\b/, /^(por|desde) (fuera|afuera)\b/, /^exterior\b/, /^(from )?(the )?outside\b/, /^(solo )?(por )?fuera\b/, /^exteriores?\b/, /^dall esterno\b/, /^(de|della) (cocina|cuina)\b/, /^(de )?(cocina|cooking|culinaria|idiomas|baile|danza|musica|language|languages|dance|lingue|cucina)\b/];
const POST_REF = [/^(punto|point) (de )?(encuentro|meeting|reunion)\b/, /^(meeting|meet|encuentro|recoger|pickup|espera|wait|taxi|uber|tren|train|bus|metro|traslado|transfer|parada|stop|estacion|station)\b/];
let LUGARES_FN = () => [];
const esLugarComida = (p) => { if (!p.lugar_id) return false; const l = (LUGARES_FN() || []).find(x => x && x.id === p.lugar_id); return !!l && l.tipo === 'comida'; };
// Texto -> palabras normalizadas y '|' donde hay un corte de cláusula (coma, dos puntos, guion, paréntesis, barra, más).
const palabras = t => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\bb ?& ?b\b/g, 'bnb').replace(/[,;:()\[\]\/+&–—]| - |- | -/g, ' | ').replace(/[^a-z0-9|]+/g, ' ').trim().split(' ').filter(Boolean);
// Una letra de diferencia (sustitución, falta o sobra) en nombres de 7 letras o más; plural con «s».
const distUno = (a, b) => { if (a === b) return true; if (Math.abs(a.length - b.length) > 1) return false; let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++; if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1); return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1); };
const mismaPalabra = (tok, w) => tok === w || (w.length >= 5 && (tok === w + 's' || tok + 's' === w)) || (w.length >= 7 && distUno(tok, w));
// Contracciones («al», «del», «dal», «agli») se leen como preposición + artículo.
const CONTRAE = { al: 'a', ai: 'a', agli: 'a', all: 'a', alla: 'a', allo: 'a', alle: 'a', del: 'de', dal: 'da', dalla: 'da', dall: 'da', dallo: 'da', dei: 'di', degli: 'di', dello: 'di', della: 'di', dell: 'di', delle: 'di' };
const canon = w => CONTRAE[w] || w;
const empiezaRef = (toks, k) => { for (const r of REF_PREPS) if (r.every((w, j) => canon(toks[k + j] ?? '') === w || toks[k + j] === w)) return r.length; return 0; };
// ¿Hace la palabra en `i` de la sede una referencia o algo que no es una visita?
function esReferencia(toks, i, tarea = false) {
  let bloqueo = false, quebrado = false, accion = false;
  for (let k = 0; k < i; k++) {
    const w = toks[k];
    if ((SECUENCIA.has(w) || ((w === 'despues' || w === 'afterwards') && (toks[k - 1] === 'y' || toks[k - 1] === '|') && !['de', 'del'].includes(toks[k + 1]))) && (bloqueo || accion)) { bloqueo = false; quebrado = false; accion = false; continue; }
    if (w === '|' || CORTE.has(w)) { if (accion || bloqueo) quebrado = true; accion = false; continue; }
    if (NO_VISITA.has(w) || (tarea && BOLETO.has(w)) || ((w === 'ticket' || w === 'tickets') && (toks[k + 1] === 'for' || toks[k + 1] === 'to'))) { if (!accion) { bloqueo = true; quebrado = false; } continue; }
    if (ACCION.has(w)) { if (bloqueo && quebrado) bloqueo = false; accion = true; continue; }
    if (DIRECCION.has(w)) {
      let m = k + 1; while (m < i && (ARTICULOS.has(toks[m]) || toks[m] === 'de' || toks[m] === 'di')) m++;
      if (m === i) return true;
    }
    const n = empiezaRef(toks, k);
    if (n) { let m = k + n; while (m < i && (ARTICULOS.has(toks[m]) || TIPO_SEDE.has(toks[m]))) m++; if (m === i) return true; }
  }
  return bloqueo;
}
// «Caminata hasta el Castel Sant'Angelo», «Mirar el Coliseo desde la terraza del hotel», «Ver el Duomo desde el puente»: se llega o se mira, no se entra.
function miraDesdeOtroLado(toks, i, fin) {
  let ini = i; while (ini > 0 && toks[ini - 1] !== '|') ini--;
  let fn = fin; while (fn < toks.length && toks[fn] !== '|') fn++;
  const antes = toks.slice(ini, i), despues = toks.slice(fin, fn);
  const ultimo = antes.length ? antes.map((w, k) => (HASTA.has(w) ? k : -1)).filter(k => k >= 0).pop() : undefined;
  if (ultimo !== undefined && antes.slice(0, ultimo).some(w => CAMINA.has(w)) && antes.slice(ultimo + 1).every(w => ARTICULOS.has(w) || TIPO_SEDE.has(w) || w === 'a')) return true;
  const k = despues.findIndex(w => DESDE.has(w));
  return k >= 0 && (antes.some(w => MIRA.has(w)) || despues.slice(k + 1, k + 5).some(w => LUGAR_VISTA.has(w) || NO_VISITA.has(w)));
}
// ¿La visita que empieza en la palabra `i` y termina antes de `fin` es el núcleo de la actividad? (referencias, exteriores, trayectos y trámites no cuentan)
function visitaEn(p, toks, i, fin) {
  const tarea = toks.some(w => TAREA_HECHA.test(w)) && toks.some(w => BOLETO.has(w));
  if (esReferencia(toks, i, tarea)) return false;
  if (ciudadAjena(toks, i, fin) || HOMONIMO.test(toks.join(' '))) return false;
  if (miraDesdeOtroLado(toks, i, fin)) return false;
  const despues = toks.slice(fin);
  if (toks.slice(0, i).some(w => LLEGADA.has(w)) && despues.some((w, k) => VEHICULO.has(w) || ((w === 'desde' || w === 'from' || w === 'da') && (OTRAS_CIUDADES.has(despues[k + 1]) || CIUDADES_VIAJE.some(c => esConcepto(despues[k + 1] ?? '', c)))))) return false;
  const resto = despues.join(' ').replace(/^\| /, '');
  if (DESPUES_EXTERIOR.some(r => r.test(despues.filter(x => x !== '|').join(' ')))) return false;
  if (despues[0] === '|' && POST_REF.some(r => r.test(resto))) return false;
  // «… desde el hotel»: la sede es el destino de un trayecto que sale de otra clase de lugar.
  if (despues.some((w, k) => (w === 'desde' || w === 'from') && NO_VISITA.has(despues[k + 1] ?? '') || NO_VISITA.has(despues[k + 2] ?? '') && ARTICULOS.has(despues[k + 1] ?? '') && (w === 'desde' || w === 'from'))) return false;
  return true;
}
const SIN_VISITA_EXTERIOR = / tour exterior| exterior tour| exterior walk|paseo exterior/;
function nombraVisita(p, t, frase) {
  const toks = palabras(t), fr = palabras(frase).filter(w => w !== '|');
  if (!toks.length || esLugarComida(p) || SIN_VISITA_EXTERIOR.test(' ' + toks.join(' '))) return false;
  for (let i = 0; i + fr.length <= toks.length; i++) {
    if (fr.some((w, k) => !mismaPalabra(toks[i + k], w))) continue;
    if (visitaEn(p, toks, i, i + fr.length)) return true;
  }
  return false;
}
// Conjunto de conceptos: todos presentes en la misma cláusula y a pocas palabras unos de otros (en cualquier orden); los «@ciudad» piden además esa ciudad.
function nombraVisitaPorPalabras(p, t, conjunto, sedes) {
  const toks = palabras(t);
  if (!toks.length || esLugarComida(p) || SIN_VISITA_EXTERIOR.test(' ' + toks.join(' '))) return false;
  // Una ciudad que es parte del nombre («Museo Arqueológico de Nápoles») basta con que esté en el texto, aunque sea en otra cláusula («Nápoles: museo arqueológico»); no cuenta para la cercanía.
  const todas = conjunto.filter(c => c[0] !== '@'), ciudadesTexto = todas.filter(c => CIUDADES_VIAJE.includes(c)), cs = todas.filter(c => !CIUDADES_VIAJE.includes(c)), ciudades = conjunto.filter(c => c[0] === '@').map(c => c.slice(1));
  if (!cs.length || !ciudades.every(c => ciudadCoincide(toks, p, c, sedes)) || !ciudadesTexto.every(c => toks.some(w => esConcepto(w, c)))) return false;
  const donde = cs.map(c => toks.map((w, i) => (w !== '|' && esConcepto(w, c) ? i : -1)).filter(i => i >= 0));
  if (donde.some(x => !x.length)) return false;
  // Se prueba cada aparición de la primera palabra como ancla y, de las demás, la más cercana a ella.
  for (const a of donde[0]) {
    const idx = [a]; let ok = true;
    for (const x of donde.slice(1)) { const q = x.reduce((m, j) => Math.abs(j - a) < Math.abs(m - a) ? j : m, x[0]); idx.push(q); }
    const ini = Math.min(...idx), fin = Math.max(...idx) + 1;
    if (fin - ini > 7 || toks.slice(ini, fin).includes('|')) ok = false;
    if (ok && new Set(idx).size === idx.length && visitaEn(p, toks, ini, fin)) return true;
  }
  return false;
}
// Los conjuntos de una sede: los suyos, o los que salen del nombre del catálogo.
const nucleosDe = s => NUCLEOS[s.id] || nucleoDelCatalogo(s);
const nombraSede = (p, t, s, sedes) => (ALIAS_SEDE[s.id] || []).some(f => nombraVisita(p, t, f)) || nucleosDe(s).some(c => nombraVisitaPorPalabras(p, t, c, sedes));

// Qué sedes nombra cada actividad. Devuelve { porActividad: Map(id -> [sede]), ambiguas: Set(sede.id) }.
// Una sede es ambigua si la nombran dos o más actividades vivas que de verdad nombran la visita: entonces no se le pone enlace a ninguna (no se adivina cuál es la buena).
// Una referencia («cena cerca del Coliseo») no cuenta ni empareja ni compite.
export function emparejarSedes(plan, sedes) {
  const act = vivos(plan), porActividad = new Map(), cuenta = new Map();
  for (const p of act) {
    const ts = textosDe(p), hallan = (sedes || []).filter(s => ts.some(t => nombraSede(p, t, s, sedes)));
    if (hallan.length) porActividad.set(p.id, hallan);
    for (const s of hallan) cuenta.set(s.id, (cuenta.get(s.id) || 0) + 1);
  }
  return { porActividad, ambiguas: new Set([...cuenta].filter(([, n]) => n > 1).map(([id]) => id)) };
}

// Enlace oficial de una sede, con el estado que dice el dato. «no confirmado» no ofrece enlace: se dice tal cual.
// La apertura de venta sale de una regla pública de la sede (fecha fija, o tantos días antes de la visita) y del día que la actividad tiene HOY
// en el plan: si la actividad se mueve, la fecha se mueve con ella. El dato público no lleva fechas del itinerario.
export function ventaAbre(s, p) {
  const iso = x => /^\d{4}-\d{2}-\d{2}$/.test(String(x || ''));
  if (iso(s?.venta_desde)) return s.venta_desde;
  const n = Number(s?.venta_dias_antes);
  if (!Number.isFinite(n) || n <= 0 || !Number.isFinite(Number(p?.d)) || p?.d === '' || p?.d == null) return null;
  const f = new Date(fechaIsoDia(Number(p.d)) + 'T00:00:00Z'); if (isNaN(f)) return null;
  f.setUTCDate(f.getUTCDate() - n); return f.toISOString().slice(0, 10);
}
const iso2 = x => /^\d{4}-\d{2}-\d{2}$/.test(String(x || ''));
export function enlaceDeSede(s, p = null) {
  const url = httpsUrl(s?.compra_oficial), est = s?.estado === 'oficial' ? 'oficial' : s?.estado === 'parcial' ? 'parcial' : 'no_confirmado';
  const abre = ventaAbre(s, p);
  // v53 (PEND-04): `venta_calculada` = la fecha sale de «tantos días antes» (habitual, no confirmada), no de una fecha fija publicada.
  return { sede: s?.id || null, nombre: s?.sede || '', url: est === 'no_confirmado' ? '' : url, estado: est, venta_abre: abre, venta_calculada: !!abre && !iso2(s?.venta_desde), venta_no_publica: !abre && s?.venta_regla === 'no_publica' };
}
// Enlaces oficiales para una actividad: solo de las sedes inequívocas. Vacío si no hay emparejamiento seguro.
export function enlacesDeActividad(p, emp, sedes) {
  const hs = (emp.porActividad.get(p.id) || []).filter(s => !emp.ambiguas.has(s.id));
  return hs.map(s => enlaceDeSede(s, p));
}

// Dos visitas se enciman si sus horas se cruzan; sin hora en alguna, se supone que sí (no se puede saber).
const minutos = p => { const m = /^(\d{1,2}):(\d{2})$/.exec(String(p.h || '')); return m ? +m[1] * 60 + +m[2] : null; };
const encima = (a, b) => { const x = minutos(a), y = minutos(b); if (x == null || y == null) return true; return x < y + (+b.dur_min || 60) && y < x + (+a.dur_min || 60); };
// Dos actividades vivas del mismo día que nombran la misma sede Y se enciman (o que mismoLugar detecta): posible repetido. Map(id -> [ids]).
// Dos visitas a la misma sede el mismo día que NO se enciman cuentan dos entradas y no llevan el rótulo (no es un repetido: es otra visita).
export function posiblesRepetidos(plan, sedes, lug = {}) {
  const act = vivos(plan), emp = emparejarSedes(act, sedes), out = new Map();
  const anota = (a, b) => { out.set(a.id, [...new Set([...(out.get(a.id) || []), b.id])]); };
  for (let i = 0; i < act.length; i++) for (let j = i + 1; j < act.length; j++) {
    const a = act[i], b = act[j]; if (a.d !== b.d) continue;
    const sa = (emp.porActividad.get(a.id) || []).map(s => s.id), sb = (emp.porActividad.get(b.id) || []).map(s => s.id);
    if ((sa.some(x => sb.includes(x)) && encima(a, b)) || mismoLugar(a, b, lug)) { anota(a, b); anota(b, a); }
  }
  return out;
}

// Estados separados de una reserva de actividad: confirmación, pago y cancelación. Cada uno sale de su propio dato.
export function estadoReserva(p, { pagos = [], tc = null, tieneCancelada = true } = {}) {
  const cancelada = !!(tieneCancelada && p.cancelada);
  const codigo = p.reservado && !/^\s*(s[ií]|yes)\s*$/i.test(String(p.reservado)) ? String(p.reservado).trim() : '';
  const otroDia = !!p.reservado && p.reservado_d != null && +p.reservado_d !== +p.d;
  const conf = cancelada ? 'cancelada' : !p.reservado ? 'sin_reservar' : otroDia ? 'otro_dia' : 'reservada';
  const costo = p.costo_eur === null || p.costo_eur === undefined || p.costo_eur === '' ? null : +p.costo_eur;
  const real = costoRealDePlan(p.id, pagos, tc);
  let pago;
  if (costo === 0) pago = { tipo: 'gratis' };
  else if (costo > 0) {
    if (!real.n) pago = { tipo: 'sin_pagar', total: costo };
    else if (real.sinConvertir && !real.eur) pago = { tipo: 'registrado', n: real.n, total: costo };
    else pago = { tipo: real.eur + 0.005 >= costo ? 'pagado' : 'parcial', pagado: real.eur, total: costo };
  } else pago = real.n ? { tipo: 'pagado_sin_costo', pagado: real.eur, n: real.n } : { tipo: 'sin_dato' };
  return { conf, codigo, cancelada, pago };
}
// ¿Cuenta como reservada de verdad? (numerador de la tarjeta y del avance)
export const reservaVigente = p => !!p.reservado && !p.cancelada && !(p.reservado_d != null && +p.reservado_d !== +p.d);

// Denominador: lo que el plan exige de verdad (boleto obligatorio o ya reservado), vivo, en orden de día y hora.
// Las filas de prueba (origen o fuente 'prueba', predicado esPrueba de reglas.js) no son requisitos: se ven aparte con su rótulo y no entran en ninguna cuenta.
// W · A3: una actividad que empareja sin duda con una sede oficial de venta de entradas cuenta como requisito aunque nadie la haya marcado («detectado por la sede»),
// salvo que la persona haya dicho «no requiere boleto» (plan.sin_boleto). R3: sin esa columna se detecta igual; lo único que falta es poder GUARDAR «no requiere boleto».
// R2: dos visitas reales a la misma sede cuentan las dos (no se adivina cuál es la buena); el enlace de compra sí se omite si hay duda.
let SEDES = [], DETECCION_ACTIVA = () => true;
export function detectadasPorSede(plan) {
  if (!SEDES.length || !DETECCION_ACTIVA(plan)) return new Set();
  const emp = emparejarSedes(plan, SEDES), out = new Set();
  // R2: varias visitas reales a la misma sede cuentan todas (cada una pide su entrada); si son del mismo día, posiblesRepetidos las marca.
  // Si dos visitas a la misma sede son del mismo día y se enciman (o no traen hora), son con toda probabilidad la misma visita: pide UNA entrada y la otra queda como posible repetido (posiblesRepetidos).
  const aceptadas = [];
  for (const p of vivos(plan)) {
    const ss = (emp.porActividad.get(p.id) || []).map(s => s.id); if (p.sin_boleto || !ss.length) continue;
    if (aceptadas.some(q => +q.d === +p.d && q.sedes.some(x => ss.includes(x)) && encima(q.p, p))) continue;
    aceptadas.push({ p, d: p.d, sedes: ss }); out.add(p.id);
  }
  return out;
}
// activa: función que dice si la base ya trae la columna plan.sin_boleto (la app pasa planTiene); sin ella se activa siempre (Node).
// R3: la detección ya NO depende de la columna; `activa` se conserva por compatibilidad y solo la pruebas la apagan. lugaresFn: devuelve los lugares (para saber si el lugar_id es un restaurante).
export function fijarSedes(sedes, activa = () => true, lugaresFn = null, ciudadDeDia = null) { CIUDAD_DIA = typeof ciudadDeDia === 'function' ? ciudadDeDia : null; SEDES = Array.isArray(sedes) ? sedes : []; DETECCION_ACTIVA = typeof activa === 'function' ? activa : () => true; LUGARES_FN = typeof lugaresFn === 'function' ? lugaresFn : () => []; fijarDetectorSedes(detectadasPorSede); }
// ¿Por qué cuenta como requisito? 'marcada' (entrada obligatoria o ya reservada) o 'sede' (detectada por la sede oficial).
export const origenRequisito = (p, detectadas) => p.boleto_obligatorio || p.reservado ? 'marcada' : detectadas && detectadas.has(p.id) ? 'sede' : null;
const pideReserva = (p, det) => !!p.reservado || exigeEntrada(p, det);
const porDiaHora = (a, b) => { const hora = p => /^\d{1,2}:\d{2}$/.test(String(p.h || '')) ? +String(p.h).split(':')[0] * 60 + +String(p.h).split(':')[1] : 1e4; return a.d - b.d || hora(a) - hora(b); };
export function requisitos(plan) {
  const det = entradasDetectadas(plan);
  return vivos(plan).filter(p => pideReserva(p, det) && !esPrueba(p)).sort(porDiaHora);
}
// Filas de prueba que pedirían reserva: solo para mostrarlas con su rótulo, nunca para contarlas.
export function requisitosPrueba(plan) {
  const det = entradasDetectadas(plan);
  return vivos(plan).filter(p => pideReserva(p, det) && esPrueba(p)).sort(porDiaHora);
}
// Una sola cuenta de Reservas: la usan la sección y la portada de Trip. total = requisitos reales; ok = los que tienen reserva vigente.
export function cuentaReservas(plan) {
  const r = requisitos(plan);
  return { total: r.length, ok: r.filter(reservaVigente).length };
}
// Código de reserva de una actividad (vacío si solo dice «sí»). Una sola regla para el índice, Día y la ficha.
export const codigoActividad = p => p.reservado && !/^\s*(s[ií]|yes)\s*$/i.test(String(p.reservado)) ? String(p.reservado).trim() : '';
// ¿Cambió la reserva desde que se guardó el archivo? Devuelve motivos: 'dia', 'codigo' o 'sin_registro'.
// Los archivos viejos no anotaron el código: solo se dice «no se puede saber» si hoy la reserva tiene código (si no hay nada que comparar, no hay aviso).
export function motivosObsoleto(fila, guardado) {
  if (!guardado || !fila) return [];
  const out = [], n = x => x == null || x === '' ? null : +x;
  if (n(guardado.d) !== null && n(fila.d) !== null && n(guardado.d) !== n(fila.d)) out.push('dia');
  const hoy = String(fila.codigo ?? '').trim();
  if (typeof guardado.codigo === 'string') { const antes = guardado.codigo.trim(); if (antes && antes !== hoy) out.push('codigo'); }
  else if (hoy) out.push('sin_registro');
  return out;
}
// Orden por plazo: primero lo pendiente con fecha límite conocida (la más cercana arriba), luego lo pendiente de plazo desconocido (por día), al final lo ya reservado.
// Cada fila lleva plazo: 'AAAA-MM-DD' o null (desconocido).
export function ordenarReservas(plan) {
  const lista = requisitos(plan).map(p => ({ p, pendiente: !reservaVigente(p), plazo: /^\d{4}-\d{2}-\d{2}/.test(String(p.compra_antes || '')) ? String(p.compra_antes).slice(0, 10) : null }));
  const grupo = x => x.pendiente ? (x.plazo ? 0 : 1) : 2;
  return lista.map((x, i) => ({ ...x, i })).sort((a, b) => grupo(a) - grupo(b) || (grupo(a) === 0 ? (a.plazo < b.plazo ? -1 : a.plazo > b.plazo ? 1 : 0) : 0) || a.i - b.i).map(({ i, ...x }) => x);
}

// Dos sentidos para una tarea manual que dice una fecha distinta a la del plan. Nunca decide: solo ofrece.
// igualarTarea: poner en la tarea la fecha del plan. moverPlan: llevar la actividad al día de la tarea (si ese día existe en el viaje).
export function sentidosFecha(tarea, plan, dias = []) {
  const escrito = diaEscritoEnTarea(tarea?.txt || ''); if (!tarea?.fecha && escrito == null) return null;
  const a = actividadDeTarea(tarea, vivos(plan)); if (!a || !a.d) return null;
  const fp = fechaIsoDia(a.d), diaTarea = escrito != null ? escrito : tarea.fecha ? dias.find(d => fechaIsoDia(d) === String(tarea.fecha).slice(0, 10)) ?? null : null;
  const difiere = tarea.fecha ? fp !== String(tarea.fecha).slice(0, 10) : escrito !== a.d;
  if (!difiere) return null;
  return { actividad: a, fechaPlan: fp, diaTarea: dias.includes(diaTarea) ? diaTarea : null,
    igualarTarea: tarea.fecha ? { id: tarea.id, fecha: fp } : null, editarTarea: { id: tarea.id }, moverPlan: dias.includes(diaTarea) ? { id: a.id, d: diaTarea } : { id: a.id, d: null } };
}

// ---- Índice único de documentos ----
const esVuelo = t => /vuelo|avi[oó]n|flight|plane|fiumicino|aeropuerto|airport/i.test(`${t.medio || ''} ${t.medio_en || ''}`);
// Llave del archivo de cada reserva en el almacén del teléfono: la misma que ya usan Día y la ficha para actividades y traslados; los hoteles llevan prefijo.
export const llaveArchivo = { actividad: p => String(p.id), traslado: t => String(t.id), estancia: h => 'hotel:' + h.id };
// Filas del índice: una por estancia, traslado/vuelo y actividad que pide entrada o ya está reservada. Código y archivo son dos cosas distintas.
// guardados: Map(reserva_id -> {bytes, tipo}) leído del teléfono, o null si todavía no se pudo leer (entonces no se afirma nada del archivo).
export function indiceDocs({ hoteles = [], traslados = [], plan = [], guardados = null } = {}) {
  const arch = clave => guardados === null ? 'sin_leer' : guardados.has(clave) ? 'guardado' : 'no_guardado';
  const filas = [];
  for (const h of vivos(hoteles).filter(x => !esPrueba(x)).sort((a, b) => a.desde - b.desde)) filas.push({ tipo: 'estancia', id: h.id, clave: llaveArchivo.estancia(h), titulo: h.nombre, d: h.desde, codigo: h.confirmacion ? String(h.confirmacion) : '', pagado: h.pagado_por ? true : null, cancela_hasta: h.cancela_hasta ? String(h.cancela_hasta).slice(0, 10) : null, necesitaArchivo: !!h.confirmacion });
  for (const t of vivos(traslados).filter(x => !esPrueba(x)).sort((a, b) => a.d - b.d)) filas.push({ tipo: esVuelo(t) ? 'vuelo' : 'traslado', id: t.id, clave: llaveArchivo.traslado(t), titulo: `${t.de} → ${t.a}`, de: t.de, a: t.a, d: t.d, codigo: t.boleto ? String(t.boleto) : '', pagado: 'pagado' in t ? !!t.pagado : null, necesitaArchivo: true });
  for (const p of requisitos(plan)) filas.push({ tipo: 'actividad', id: p.id, clave: llaveArchivo.actividad(p), titulo: p.txt, d: p.d, codigo: codigoActividad(p), cancelada: !!p.cancelada, otroDia: !!p.reservado && p.reservado_d != null && +p.reservado_d !== +p.d, reservada: !!p.reservado, reservado_d: p.reservado_d ?? null, necesitaArchivo: true });
  for (const f of filas) { const a = arch(f.clave); f.archivo = a === 'no_guardado' && !f.codigo && !f.necesitaArchivo ? 'sin_archivo' : a; }
  return filas;
}
// Archivos guardados cuya reserva ya no existe (borrada o quitada): se señalan, nunca se borran solos.
// Si no hay nada cargado todavía (viaje vacío) no se afirma nada: sin datos no hay huérfanos.
export function archivosHuerfanos({ guardados = [], hoteles = [], traslados = [], plan = [] } = {}) {
  if (!vivos(hoteles).length && !vivos(traslados).length && !vivos(plan).length) return [];
  const claves = new Set([...vivos(hoteles).map(llaveArchivo.estancia), ...vivos(traslados).map(llaveArchivo.traslado), ...vivos(plan).map(llaveArchivo.actividad)]);
  return guardados.filter(g => !claves.has(String(g.reserva_id)));
}
