// Lógica pura del vigía de entorno: sin red, sin Deno, sin dependencias. La importa index.ts y la prueba scripts/prueba_vigia.mjs.
// Todo recibe y devuelve datos simples (objetos, arreglos, texto) para poder probarlo con fixtures.

// ── Calendario del viaje: sale de la fila única de public.viaje (../_shared/viaje.js leerViaje), nunca del código ──
// calendarioDe(viaje) → cal con: dias, ciudad{d}, ciudadNoche{d}, regionDias{región:[d]}, diasRoma, anio, mes, mesEn, mesEs, inicioDia(d), finDia(d), diaDeViaje(ms).
// Sin viaje (null) devuelve null y los lectores que dependen de él se omiten con un motivo. Las funciones de abajo reciben `cal` como último parámetro.
const REGION_DE = { Roma: 'Lazio', 'Nápoles': 'Campania', Pompeya: 'Campania', Florencia: 'Toscana', Siena: 'Toscana', 'San Gimignano': 'Toscana', Venecia: 'Veneto' }; // geografía pública
const MESES_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const MESES_ES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const SIN_ACENTOS = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// Desfase de Europa/Roma (minutos) en un día: respeta el horario de verano de cualquier fecha.
function desfaseRoma(anio, mes, d) {
  const p = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Rome', timeZoneName: 'longOffset' }).formatToParts(new Date(Date.UTC(anio, mes - 1, d, 12))).find(x => x.type === 'timeZoneName')?.value || 'GMT';
  const m = p.match(/GMT([+-])(\d{2}):(\d{2})/); return m ? (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +m[3]) : 0;
}
export function calendarioDe(viaje) {
  const a = /^(\d{4})-(\d{2})-(\d{2})/.exec(viaje?.inicio ?? ''), b = /^(\d{4})-(\d{2})-(\d{2})/.exec(viaje?.fin ?? '');
  if (!a || !b || a[1] !== b[1] || a[2] !== b[2] || +b[3] < +a[3] || !viaje.ciudad_dia || typeof viaje.ciudad_dia !== 'object') return null;
  const anio = +a[1], mes = +a[2], d0 = +a[3], d1 = +b[3];
  const ciudad = {}, ciudadNoche = {};
  for (let d = d0; d <= d1; d++) { if (typeof viaje.ciudad_dia[d] === 'string' && viaje.ciudad_dia[d]) ciudad[d] = viaje.ciudad_dia[d]; }
  for (const d of Object.keys(ciudad)) ciudadNoche[d] = typeof viaje.ciudad_noche?.[d] === 'string' && viaje.ciudad_noche[d] ? viaje.ciudad_noche[d] : ciudad[d];
  const dias = Object.keys(ciudad).map(Number).sort((x, y) => x - y);
  if (!dias.length) return null;
  const regionDias = {};
  for (const d of dias) { const r = REGION_DE[ciudad[d]]; if (r) (regionDias[r] ||= []).push(d); }
  const inicioDia = d => Date.UTC(anio, mes - 1, d, 0, 0, 0) - desfaseRoma(anio, mes, d) * 60e3;
  const finDia = d => inicioDia(d) + 24 * 3600e3;
  return {
    anio, mes, mesEn: MESES_EN[mes - 1], mesEs: MESES_ES[mes - 1], dias, ciudad, ciudadNoche, regionDias, diasRoma: dias.filter(d => ciudad[d] === 'Roma'),
    inicioDia, finDia, diaDeViaje: ms => { for (const d of dias) if (ms >= inicioDia(d) && ms < finDia(d)) return d; return null; },
  };
}
const SEVERIDADES = ['info', 'ambar', 'rojo'];
const TIPOS = ['transporte', 'clima', 'huelga', 'tren', 'seguridad', 'noticia'];

// ── Texto y fechas ──
export const sinAcentos = SIN_ACENTOS;
// Días del viaje (entre `dias`) que toca el intervalo [desde, hasta] (milisegundos; hasta null = sin fin).
export function diasEnVentana(desde, hasta, dias, cal) {
  if (!cal) return [];
  const a = Number.isFinite(desde) ? desde : -Infinity, b = Number.isFinite(hasta) ? hasta : Infinity;
  return (dias || cal.dias).filter(d => a < cal.finDia(d) && b >= cal.inicioDia(d));
}
export const ciudadCoincide = (ciudad, d, cal) => !!ciudad && !!cal?.ciudad[d] && [cal.ciudad[d], cal.ciudadNoche[d]].some(c => sinAcentos(c) === sinAcentos(ciudad));

// ── Huella estable: fuente + id externo → id de la fila (FNV-1a de 64 bits en dos mitades; igual en Node y Deno) ──
export function huella(fuente, idExterno) {
  const s = String(idExterno);
  let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ c, 0x85ebca6b) >>> 0; h2 = (h2 ^ (h2 >>> 13)) >>> 0;
  }
  return `${fuente}:${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`;
}

// ── Armado de la fila `entorno`. Devuelve null si no cumple las reglas del diseño ──
const urlValida = u => typeof u === 'string' && /^https?:\/\/[^\s]+$/.test(u);
const bi = x => x && typeof x === 'object' && typeof x.en === 'string' && typeof x.es === 'string' && x.en.trim() && x.es.trim();
const iso = x => (x == null ? null : new Date(x).toISOString());
export function armarFila(f, cal) {
  if (!f || !f.id || !urlValida(f.fuente)) return null;            // sin fuente no hay aviso
  if (!TIPOS.includes(f.tipo) || !bi(f.titulo) || !bi(f.accion)) return null; // todo aviso lleva acción concreta
  const rev = Date.parse(f.revisado); if (!Number.isFinite(rev)) return null;
  const d = f.d == null ? null : Number(f.d);
  const afecta = Array.isArray(f.afecta) ? f.afecta : [];
  if (!cal) return null;                                             // sin viaje cargado no hay día válido
  if (d != null && !cal.ciudad[d]) return null;                          // fuera del viaje
  if (d != null && !ciudadCoincide(f.ciudad, d, cal)) return null;        // ciudad que no es la de ese día
  if (d == null && !afecta.length) return null;                      // sin día ni plan cruzado: no cruza nada
  // Seguridad solo para osv; huelgas de transporte siempre para ambos.
  let para = f.para === 'osv' ? 'osv' : 'ambos';
  if (f.tipo === 'seguridad') para = 'osv';
  if (f.tipo === 'huelga') para = 'ambos';
  return {
    id: f.id, tipo: f.tipo, ciudad: f.ciudad, d,
    desde: iso(f.desde), hasta: iso(f.hasta),
    titulo: { en: f.titulo.en.trim().slice(0, 200), es: f.titulo.es.trim().slice(0, 200) },
    accion: { en: f.accion.en.trim().slice(0, 300), es: f.accion.es.trim().slice(0, 300) },
    para, severidad: SEVERIDADES.includes(f.severidad) ? f.severidad : 'info',
    fuente: f.fuente, revisado: new Date(rev).toISOString(), afecta, bruto: f.bruto ?? null, borrado: null,
  };
}

// [ronda 5] Bajas: una alerta SOLO se da de baja por (a) su cancelación explícita en la fuente, que el lector entrega como `cancelar` (claves de origen,
// bruto.clave), o (b) por haber vencido su propia hora de fin (lo hace vigia_aplicar en SQL). Que una alerta NO aparezca en una lectura no da de baja
// nada: una lectura vacía, parcial, truncada o con otro prefijo XML ya no puede retirar avisos vigentes. Por eso no hay «obsoletos» ni «conservar».

// ── Lectura de XML sin dependencias ──
export const decodificar = s => String(s ?? '')
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const etiqueta = (s, t) => { const m = s.match(new RegExp(`<${t}(?:\\s[^>]*)?>([\\s\\S]*?)</${t}>`)); return m ? decodificar(m[1]).trim() : ''; };
// Campos CAP por nombre LOCAL: «cap:event», «c:event» o «event» con cualquier prefijo XML se leen igual.
const campoCap = (s, local) => { const m = s.match(new RegExp(`<(?:[\\w.-]+:)?${local}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[\\w.-]+:)?${local}>`)); return m ? decodificar(m[1]).trim() : ''; };
export const textoDeHtml = h => decodificar(String(h ?? '').replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, ' ').replace(/<\/(p|div|li|h\d|tr|br)>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ')).replace(/[ \t\r\f\v]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();

// Un documento truncado o una página HTML (mantenimiento, 503) no es un feed vacío: lanza, y el lector conserva el estado anterior en vez de dar de baja avisos.
const cuenta = (x, re) => (x.match(re) || []).length;
export function validarAtom(xml) {
  const x = String(xml ?? '').trim();
  if (!/<feed[\s>]/.test(x) || !/<\/feed>\s*$/.test(x) || cuenta(x, /<entry[\s>]/g) !== cuenta(x, /<\/entry>/g)) throw new Error('atom_invalido');
}
export function validarRss(xml) {
  const x = String(xml ?? '').trim();
  const raiz = /<rss[\s>]/.test(x) ? /<\/rss>\s*$/ : /<(?:rdf:)?RDF[\s>]/.test(x) ? /<\/(?:rdf:)?RDF>\s*$/ : null;
  if (!raiz || !raiz.test(x) || cuenta(x, /<item[\s>]/g) !== cuenta(x, /<\/item>/g)) throw new Error('rss_invalido');
}
export function leerAtom(xml) {
  validarAtom(xml);
  const entradas = [...String(xml).matchAll(/<entry(?:\s[^>]*)?>([\s\S]*?)<\/entry>/g)];
  if (entradas.length !== cuenta(String(xml), /<(?:[\w.-]+:)?entry[\s/>]/g)) throw new Error('atom_invalido'); // alguna entrada no se pudo leer: no es «cero entradas»
  return entradas.map(m => {
    const e = m[1];
    return {
      id: etiqueta(e, 'id'), identificador: campoCap(e, 'identifier'), area: campoCap(e, 'areaDesc'), evento: campoCap(e, 'event'),
      severidad: campoCap(e, 'severity'), titulo: etiqueta(e, 'title'),
      tipoMensaje: (campoCap(e, 'msgType') || campoCap(e, 'message_type') || 'Alert').trim(), // Alert | Update | Cancel (CAP 1.2)
      referencias: (campoCap(e, 'references') || '').split(/\s+/).map(x => x.split(',')[1]).filter(Boolean), // «remitente,identificador,enviado» separados por espacio
      inicio: Date.parse(campoCap(e, 'onset') || campoCap(e, 'effective')), fin: Date.parse(campoCap(e, 'expires')),
      enlace: (e.match(/<link title="[^"]*" href="([^"]+)"/) || [])[1] || '',
    };
  });
}
export function leerRss(xml) {
  validarRss(xml);
  const items = [...String(xml).matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/g)];
  if (items.length !== cuenta(String(xml), /<(?:[\w.-]+:)?item[\s/>]/g)) throw new Error('rss_invalido');
  return items.map(m => {
    const e = m[1];
    return { titulo: etiqueta(e, 'title'), enlace: etiqueta(e, 'link'), descripcion: textoDeHtml(etiqueta(e, 'description')).slice(0, 600), fecha: Date.parse(etiqueta(e, 'pubDate')), guid: etiqueta(e, 'guid') || etiqueta(e, 'link') };
  });
}

// ── Meteoalarm: regiones del viaje, fechas en que estén ahí, de amarillo para arriba ──
const NIVEL = { yellow: 'info', orange: 'ambar', red: 'rojo' };
export function nivelMeteoalarm(evento, severidad) {
  const c = (String(evento).match(/^(Yellow|Orange|Red)/i) || [])[1]?.toLowerCase();
  if (c) return c;
  return { moderate: 'yellow', severe: 'orange', extreme: 'red' }[String(severidad).toLowerCase()] || null; // Minor = verde: no se muestra
}
const FENOMENOS = { fog: 'niebla', wind: 'viento', rain: 'lluvia', 'thunderstorm': 'tormentas', 'snow/ice': 'nieve o hielo', 'high temperature': 'calor', 'low temperature': 'frío', 'coastal event': 'oleaje en la costa', 'forest fire': 'riesgo de incendio', flood: 'inundaciones', flooding: 'inundaciones' };
const NOMBRE_NIVEL = { yellow: ['yellow', 'amarilla'], orange: ['orange', 'naranja'], red: ['red', 'roja'] };
export function filasMeteoalarm(entradas, revisado, cal, fuente = 'https://feeds.meteoalarm.org/feeds/meteoalarm-legacy-atom-italy') {
  const filas = [];
  if (!cal) return filas;
  for (const e of entradas) {
    if (/^cancel$/i.test(e.tipoMensaje || '')) continue; // una cancelación no es un aviso: sus referencias van a cancelacionesMeteoalarm
    const dias = cal.regionDias[e.area]; if (!dias) continue;
    const nivel = nivelMeteoalarm(e.evento, e.severidad); if (!nivel) continue;
    const fen = (String(e.evento).match(/^(?:Yellow|Orange|Red)\s+(.+?)\s+Warning/i) || [])[1] || 'weather';
    const fenEs = FENOMENOS[fen.toLowerCase()] || fen.toLowerCase();
    for (const d of diasEnVentana(e.inicio, e.fin, dias, cal)) {
      const ciudad = cal.ciudad[d];
      const f = armarFila({
        id: huella('meteoalarm', `${e.id}#${d}`), tipo: 'clima', ciudad, d, desde: e.inicio, hasta: e.fin,
        titulo: { en: `${NOMBRE_NIVEL[nivel][0][0].toUpperCase() + NOMBRE_NIVEL[nivel][0].slice(1)} weather warning (${fen.toLowerCase()}) in ${e.area}`, es: `Alerta ${NOMBRE_NIVEL[nivel][1]} por ${fenEs} en ${e.area}` },
        accion: nivel === 'yellow'
          ? { en: `Check the forecast on the morning of ${cal.mesEn} ${d} before heading out.`, es: `Revisa el pronóstico la mañana del ${d} de ${cal.mesEs} antes de salir.` }
          : { en: `Move outdoor plans of ${cal.mesEn} ${d} to a covered alternative and check the official warning.`, es: `Pasa los planes al aire libre del ${d} de ${cal.mesEs} a una opción techada y revisa el aviso oficial.` },
        para: 'ambos', severidad: NIVEL[nivel], fuente: urlValida(e.enlace) ? e.enlace : fuente, revisado,
        bruto: { lector: 'meteoalarm', clave: e.identificador || e.id, evento: e.evento, area: e.area, severidad_cap: e.severidad, ficha: e.enlace, oficial: true },
      }, cal);
      if (f) filas.push(f);
    }
  }
  return filas;
}
// Cancelación explícita en CAP: un mensaje «Cancel» o «Update» retira las alertas que nombra en `references` (la de Update la sustituye su propia fila).
export const cancelacionesMeteoalarm = entradas => [...new Set((entradas || []).filter(e => /^(cancel|update)$/i.test(e.tipoMensaje || '')).flatMap(e => e.referencias || []))];
// GTFS-RT: una entidad con is_deleted es la cancelación explícita de esa alerta.
export const cancelacionesRoma = feed => [...new Set((feed?.entity || []).filter(x => x.isDeleted && x.id != null).map(x => String(x.id)))];

// ── Roma GTFS-RT: avisos de servicio ──
export const textoAviso = (t) => (t?.translation || []).find(x => x.language === 'it')?.text || t?.translation?.[0]?.text || '';
const PARADAS_VACIAS = new Set(['via', 'viale', 'piazza', 'piazzale', 'largo', 'corso', 'lungotevere', 'ponte', 'santa', 'santo', 'della', 'delle', 'degli', 'dell', 'fontana', 'museo', 'roma', 'parco', 'ristorante', 'trattoria', 'cena', 'comida', 'desayuno', 'visita', 'paseo', 'llegada', 'salida', 'hotel', 'caminata', 'check']);
// Palabras de lugar o calle sacadas de lo que el plan tiene ese día (lugar y texto). Sin acentos, minúsculas.
export function palabrasDeLugares(filasPlan) {
  const set = new Set();
  for (const p of filasPlan || []) for (const w of sinAcentos(`${p.lugar || ''} ${p.txt || ''}`).match(/[a-z]{5,}/g) || []) if (!PARADAS_VACIAS.has(w)) set.add(w);
  return [...set];
}
// Líneas (bus, tram, metro) que el plan nombra ese día, más `lineas_usadas` si la fila del plan la trae (arreglo o texto).
export function lineasUsadas(filasPlan) {
  const set = new Set();
  for (const p of filasPlan || []) {
    for (const m of `${p.txt || ''} ${p.nota || ''} ${p.lugar || ''}`.matchAll(/\b(?:bus|autob[uú]s|tram|tranv[ií]a|metro|l[ií]nea|linea|line)\s+([A-Z]?\d{1,3}[A-Z]?|[ABC])\b/gi)) set.add(m[1].toUpperCase());
    const l = p.lineas_usadas; if (l) for (const x of Array.isArray(l) ? l : String(l).split(/[,\s]+/)) if (String(x).trim()) set.add(String(x).trim().toUpperCase());
  }
  return set;
}
export function distanciaM(a, b) {
  const R = 6371000, r = x => x * Math.PI / 180, dLa = r(b.lat - a.lat), dLn = r(b.lng - a.lng);
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLn / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
export const cercaDe = (punto, lugares, radio = 600) => !!punto && Number.isFinite(punto.lat) && Number.isFinite(punto.lng) && (lugares || []).some(l => Number.isFinite(l.lat) && Number.isFinite(l.lng) && distanciaM(punto, l) <= radio);
const EFECTO_SEV = { NO_SERVICE: 'ambar', REDUCED_SERVICE: 'info', SIGNIFICANT_DELAYS: 'ambar', DETOUR: 'info', MODIFIED_SERVICE: 'info', STOP_MOVED: 'info', ADDITIONAL_SERVICE: 'info' };
const aSegundos = x => (x == null ? null : Number(x));

// feed = FeedMessage ya decodificado (toObject, camelCase). plan = filas del plan (sin borrar). paradas = {stopId: {lat,lng}} opcional.
export function filasRoma(feed, plan, revisado, cal, fuente = 'https://romamobilita.it/wp-content/uploads/shared/rome_rtgtfs_service_alerts_feed.pb', paradas = {}) {
  const filas = [], porDia = {};
  if (!cal) return filas;
  for (const d of cal.diasRoma) { const p = (plan || []).filter(x => x.d === d); porDia[d] = { plan: p, palabras: palabrasDeLugares(p), lineas: lineasUsadas(p), lugares: p.filter(x => Number.isFinite(x.lat) && Number.isFinite(x.lng)) }; }
  for (const ent of feed?.entity || []) {
    if (ent.isDeleted || !ent.alert) continue;
    const a = ent.alert, rutas = [...new Set((a.informedEntity || []).map(x => x.routeId).filter(Boolean).map(String))];
    const titulo = textoAviso(a.headerText).trim(), desc = textoAviso(a.descriptionText).trim();
    if (!titulo && !desc) continue;
    const periodos = a.activePeriod?.length ? a.activePeriod : [{}];
    const dias = [...new Set(periodos.flatMap(p => diasEnVentana(p.start != null ? aSegundos(p.start) * 1000 : -Infinity, p.end != null ? aSegundos(p.end) * 1000 : Infinity, cal.diasRoma, cal)))].sort((x, y) => x - y);
    const txt = sinAcentos(`${titulo} ${desc}`);
    const puntos = (a.informedEntity || []).map(x => paradas[x.stopId]).filter(Boolean);
    for (const d of dias) {
      const c = porDia[d]; if (!c.plan.length) continue;
      const porCerca = puntos.some(pt => cercaDe(pt, c.lugares));
      const porCalle = c.palabras.filter(w => new RegExp(`\\b${w}\\b`).test(txt));
      const porLinea = rutas.filter(r => c.lineas.has(r.toUpperCase()));
      if (!porCerca && !porCalle.length && !porLinea.length) continue;
      const afecta = c.plan.filter(p => porCerca || porCalle.some(w => sinAcentos(`${p.lugar || ''} ${p.txt || ''}`).includes(w)) || porLinea.some(r => sinAcentos(`${p.txt || ''} ${p.nota || ''}`).includes(r.toLowerCase()))).map(p => p.id).filter(Boolean);
      const p0 = periodos[0];
      const f = armarFila({
        id: huella('roma', `${ent.id}#${d}`), tipo: 'transporte', ciudad: 'Roma', d,
        desde: p0.start != null ? aSegundos(p0.start) * 1000 : null, hasta: p0.end != null ? aSegundos(p0.end) * 1000 : null,
        titulo: { en: `Rome transit notice: ${titulo || desc.slice(0, 80)}`, es: `Aviso de transporte en Roma: ${titulo || desc.slice(0, 80)}` },
        accion: { en: `Check the detour or closure (in Italian on the source) before moving on ${cal.mesEn} ${d}; walk or take a taxi if your line is affected.`, es: `Revisa el desvío o cierre (en italiano en la fuente) antes de moverte el ${d} de mayo; camina o toma taxi si tu línea está afectada.` },
        para: 'ambos', severidad: EFECTO_SEV[a.effect] || 'info', fuente, revisado, afecta,
        bruto: { lector: 'roma', clave: String(ent.id), alerta: ent.id, rutas, efecto: a.effect, causa: a.cause, texto: desc.slice(0, 800), coincidencia: porCerca ? 'cercania' : porCalle.length ? 'calle' : 'linea', oficial: true },
      }, cal);
      if (f) filas.push(f);
    }
  }
  return filas;
}

// ── Noticias y huelgas: filtro de palabras y armado desde la extracción del agente ──
export const PALABRAS_CLAVE = /sciopero|scioperi|chius[oae]|chiusura|deviazion|manifestazion|corteo|blocco|cancellat|soppress|sospes|interrott|stato di agitazione|acqua alta|ztl|rapin|scippo|borseggi|truffa|furti/i;
export function candidatosNoticias(items, { ahora = Date.now(), maxDias = 30, tope = 25 } = {}) {
  return (items || []).filter(i => i.titulo && PALABRAS_CLAVE.test(`${i.titulo} ${i.descripcion || ''}`) && (!Number.isFinite(i.fecha) || ahora - i.fecha <= maxDias * 86400e3)).slice(0, tope);
}
// Líneas de una página oficial (RFI, Trenitalia) que contienen palabras clave, con una línea de contexto.
export function lineasClave(texto, tope = 60) {
  const l = String(texto).split('\n').map(x => x.trim()).filter(Boolean), out = [];
  l.forEach((x, i) => { if (x.length < 400 && PALABRAS_CLAVE.test(x) && !out.includes(i)) out.push(i); });
  return out.slice(0, tope).map(i => l[i]);
}
// ext: salida de Claude para un candidato {relevante, d, ciudad, tipo, titulo{en,es}, accion{en,es}, para}.
export function filaDeExtraccion(ext, fuenteUrl, idExterno, revisado, lector = 'noticias', feed = null, cal = null) {
  if (!cal || !ext || !ext.relevante || ext.d == null || !ciudadCoincide(ext.ciudad, ext.d, cal)) return null;
  const tipo = ['huelga', 'seguridad', 'transporte', 'noticia'].includes(ext.tipo) ? ext.tipo : 'noticia';
  return armarFila({
    id: huella(lector, `${idExterno}#${ext.d}`), tipo, ciudad: cal.ciudad[ext.d], d: ext.d, desde: cal.inicioDia(ext.d), hasta: cal.finDia(ext.d),
    titulo: ext.titulo, accion: ext.accion, para: ext.para, severidad: tipo === 'huelga' ? 'ambar' : 'info', fuente: fuenteUrl, revisado,
    bruto: { lector, clave: idExterno, id_externo: idExterno, oficial: lector === 'paginas', ...(feed ? { feed } : {}) },
  }, cal);
}

// ── Trenes ──
export const esTren = medio => /tren|train|frecc|italo|regional|intercity|\bIC\b|\bRV\b/i.test(medio || '');
const operadorDe = t => (/italo/i.test(t) ? 'Italo' : /circumvesuviana|eav/i.test(t) ? 'EAV' : 'Trenitalia');
export function trenesDeTraslados(traslados) {
  return (traslados || []).filter(t => !t.borrado && esTren(t.medio)).map(t => {
    const txt = `${t.medio || ''} ${t.nota || ''} ${t.boleto || ''}`;
    const num = (txt.match(/\b(?:fr|fa|fb|ic|ita|rv|r|treno|train|n[ºo°.]?)\s*(\d{3,5})\b/i) || txt.match(/\b(\d{3,5})\b/) || [])[1] || null;
    return { traslado_id: t.id, numero: num, d: t.d, de: t.de, a: t.a, operador: operadorDe(txt), sale: t.sale || null };
  });
}
// Respuesta de andamentoTreno de ViaggiaTreno → estado simple.
export function estadoAndamento(j) {
  if (!j || typeof j !== 'object') return null;
  const ritardo = Number.isFinite(+j.ritardo) ? +j.ritardo : null;
  const suprimido = j.tipoTreno === 'ST' || j.provvedimento === 1 || /soppress|cancell/i.test(`${j.subTitle || ''} ${j.compInStazionePartenza?.[0] || ''}`);
  return { ritardo, suprimido, ultimo: j.stazioneUltimoRilevamento || null };
}
export const PAGINA_TRENITALIA = 'https://www.trenitalia.com/it/informazioni/Infomobilita.html';
export const PAGINA_RFI = 'https://www.rfi.it/it/news-e-media/infomobilita.html';
// Clave de origen de un aviso de tren: el traslado y su día. Una lectura EXITOSA de ViaggiaTreno que dice «puntual» es la cancelación explícita de ese aviso.
export const claveTren = tr => `${tr.traslado_id}#${tr.d}`;
export const trenPuntual = estado => !!estado && !estado.suprimido && !(estado.ritardo != null && estado.ritardo >= 15);
export function filaTren(tr, estado, revisado, fuenteVT, cal) {
  if (!cal) return null;
  const ref = tr.numero ? `${tr.operador} ${tr.numero}` : `${tr.operador} ${tr.de}-${tr.a}`;
  const base = { id: huella('tren', claveTren(tr)), tipo: 'tren', ciudad: cal.ciudad[tr.d], d: tr.d, desde: cal.inicioDia(tr.d), hasta: cal.finDia(tr.d), para: 'ambos', revisado, afecta: [tr.traslado_id].filter(Boolean) };
  if (!estado) return armarFila({ ...base, severidad: 'info', fuente: PAGINA_TRENITALIA,
    titulo: { en: `${ref}: live status not available`, es: `${ref}: estado en vivo no disponible` },
    accion: { en: 'Check the train on Trenitalia before leaving.', es: 'Revisar en Trenitalia antes de salir.' },
    bruto: { lector: 'trenes', clave: claveTren(tr), oficial: false, nota: 'ViaggiaTreno (no oficial) no respondió; enlace a la página oficial', numero: tr.numero } }, cal);
  if (estado.suprimido) return armarFila({ ...base, severidad: 'rojo', fuente: fuenteVT,
    titulo: { en: `${ref} ${tr.de} → ${tr.a} appears cancelled`, es: `${ref} ${tr.de} → ${tr.a} aparece suprimido` },
    accion: { en: 'Check Trenitalia now and look for the next train; keep your ticket for a change or refund.', es: 'Revisar en Trenitalia ahora y buscar el siguiente tren; conserven el boleto para el cambio o reembolso.' },
    bruto: { lector: 'trenes', clave: claveTren(tr), oficial: false, fuente_no_oficial: 'ViaggiaTreno', estado } }, cal);
  if (estado.ritardo != null && estado.ritardo >= 15) return armarFila({ ...base, severidad: estado.ritardo >= 60 ? 'ambar' : 'info', fuente: fuenteVT,
    titulo: { en: `${ref} ${tr.de} → ${tr.a} is ${estado.ritardo} min late`, es: `${ref} ${tr.de} → ${tr.a} lleva ${estado.ritardo} min de retraso` },
    accion: { en: 'Leave later for the station and check the board on arrival.', es: 'Salgan más tarde a la estación y confirmen en el tablero al llegar.' },
    bruto: { lector: 'trenes', clave: claveTren(tr), oficial: false, fuente_no_oficial: 'ViaggiaTreno', estado } }, cal);
  return null; // puntual: no hay aviso
}
