// GENERADO por scripts/armar_datos_publicos.py a partir de datos/estaciones.json, datos/entradas_oficial.json (solo la parte
// pública de cada sede) y web/gmail_reservas.gs.txt. No editar a mano: cambia la fuente y vuelve a correr el script.
// Aquí no va nada del itinerario: ni días ni horas del plan, ni fechas calculadas para el viaje.
export const ESTACIONES = [
 {
  "ciudad": "Roma",
  "nombre": "Roma Termini",
  "rol": "principal",
  "lat": 41.90058,
  "lng": 12.50253,
  "fuente": "OpenStreetMap vía Nominatim (osm_type=node, osm_id=251904108)",
  "consultado": "2026-12-10"
 },
 {
  "ciudad": "Roma",
  "nombre": "Roma Tiburtina",
  "rol": "alterna",
  "lat": 41.91119,
  "lng": 12.53156,
  "fuente": "OpenStreetMap vía Nominatim (osm_type=node, osm_id=1313285471)",
  "consultado": "2026-12-10"
 },
 {
  "ciudad": "Nápoles",
  "nombre": "Napoli Centrale",
  "rol": "principal",
  "lat": 40.85302,
  "lng": 14.27314,
  "fuente": "OpenStreetMap vía Nominatim (osm_type=node, osm_id=9126486961)",
  "consultado": "2026-12-10"
 },
 {
  "ciudad": "Florencia",
  "nombre": "Firenze Santa Maria Novella",
  "rol": "principal",
  "lat": 43.77757,
  "lng": 11.24742,
  "fuente": "OpenStreetMap vía Nominatim (osm_type=node, osm_id=1835203780)",
  "consultado": "2026-12-10"
 },
 {
  "ciudad": "Siena",
  "nombre": "Siena (estación de tren)",
  "rol": "principal",
  "lat": 43.33167,
  "lng": 11.3229,
  "fuente": "OpenStreetMap vía Nominatim (osm_type=node, osm_id=11539665527)",
  "consultado": "2026-12-10"
 },
 {
  "ciudad": "Venecia",
  "nombre": "Venezia Santa Lucia",
  "rol": "principal",
  "lat": 45.44108,
  "lng": 12.32103,
  "fuente": "OpenStreetMap vía Nominatim (osm_type=node, osm_id=6063641885)",
  "consultado": "2026-12-10"
 },
 {
  "ciudad": "Venecia",
  "nombre": "Venezia Mestre",
  "rol": "alterna",
  "lat": 45.48246,
  "lng": 12.2317,
  "fuente": "OpenStreetMap vía Nominatim (osm_type=node, osm_id=6063641892)",
  "consultado": "2026-12-10"
 }
];
export const ENTRADAS = {
 "verificado": "2026-12-23",
 "sedes": [
  {
   "id": "panteon",
   "sede": "Panteón",
   "compra_oficial": "https://www.museiitaliani.it/acquista-biglietto",
   "estado": "parcial",
   "venta_regla": "no_publica",
   "venta_fuente": "https://cultura.gov.it/luogo/pantheon",
   "venta_consultado": "2026-12-23",
   "horario": {}
  },
  {
   "id": "colosseo",
   "sede": "Coliseo, Foro Romano y Palatino",
   "compra_oficial": "https://ticketing.colosseo.it/en/eventi/24h-colosseo-foro-romano-palatino/",
   "estado": "parcial",
   "venta_dias_antes": 30,
   "venta_regla": "dias_antes",
   "venta_fuente": "https://colosseo.it/orari-e-biglietti/",
   "venta_consultado": "2026-12-23"
  },
  {
   "id": "castel_sant_angelo",
   "sede": "Castel Sant'Angelo",
   "compra_oficial": "https://www.museiitaliani.it/acquista-biglietto",
   "estado": "parcial",
   "venta_regla": "no_publica",
   "venta_fuente": "https://direzionemuseiroma.cultura.gov.it/en/museo-nazionale-di-castel-santangelo/",
   "venta_consultado": "2026-12-23",
   "horario": {
    "lun": null
   }
  },
  {
   "id": "maxxi",
   "sede": "MAXXI",
   "compra_oficial": "https://shop.articketing.com/en/monuments/archeoares-per-museo-maxxi-roma/tickets?s=maxxi-roma",
   "estado": "parcial",
   "venta_regla": "no_publica",
   "venta_fuente": "https://maxxi.art/en/orari-e-biglietteria/",
   "venta_consultado": "2026-12-23",
   "horario": {
    "lun": null
   }
  },
  {
   "id": "borghese",
   "sede": "Galleria Borghese",
   "compra_oficial": "https://galleriaborghese.cultura.gov.it/visita/info-biglietti/",
   "estado": "no confirmado",
   "venta_regla": "no_publica",
   "venta_fuente": "https://galleriaborghese.cultura.gov.it/nuove-modalita-acquisto-dei-biglietti-la-galleria-borghese-entra-nel-circuito-musei-italiani/",
   "venta_consultado": "2026-12-23",
   "horario": {
    "lun": null
   }
  },
  {
   "id": "vaticano",
   "sede": "Museos Vaticanos y Capilla Sixtina",
   "compra_oficial": "https://tickets.museivaticani.va/home",
   "estado": "parcial",
   "venta_regla": "no_publica",
   "venta_fuente": "https://www.museivaticani.va/content/museivaticani/en/organizza-visita/tariffe-e-biglietti.html",
   "venta_consultado": "2026-12-23",
   "horario": {
    "dom": null
   }
  },
  {
   "id": "mann",
   "sede": "Museo Archeologico Nazionale di Napoli (MANN)",
   "compra_oficial": "https://tickets.museoarcheologiconapoli.it/catalog/4D055402-7632-B083-0D75-019DAAA891F2?lang=en",
   "estado": "parcial",
   "venta_regla": "no_publica",
   "venta_fuente": "https://www.museoarcheologiconapoli.it/en/timetables-and-fares/",
   "venta_consultado": "2026-12-23",
   "horario": {
    "mar": null
   }
  },
  {
   "id": "sansevero",
   "sede": "Cappella Sansevero (Museo Cappella Sansevero)",
   "compra_oficial": "https://ticket.museosansevero.it/en/eventi/ingresso/",
   "estado": "oficial",
   "venta_dias_antes": 60,
   "venta_regla": "dias_antes",
   "venta_fuente": "https://www.museosansevero.it/en/opening-hours-and-fees",
   "venta_consultado": "2026-12-23",
   "horario": {
    "mar": null
   }
  },
  {
   "id": "pompeya",
   "sede": "Parque Arqueológico de Pompeya",
   "compra_oficial": "https://pompeii.vivaticket.it/",
   "estado": "parcial",
   "venta_regla": "no_publica",
   "venta_fuente": "https://pompeiisites.org/en/comunicati/new-ticketing-system-in-use-from-1st-january-2027/",
   "venta_consultado": "2026-12-23"
  },
  {
   "id": "duomo_cupola",
   "sede": "Duomo de Florencia: cúpula de Brunelleschi (Brunelleschi Pass)",
   "compra_oficial": "https://tickets.duomo.firenze.it/it/prodotto/biglietti/brunelleschi-pass/3006/13344",
   "estado": "parcial",
   "venta_regla": "no_publica",
   "venta_fuente": "https://duomo.firenze.it/en/720/brunelleschi-pass",
   "venta_consultado": "2026-12-12"
  },
  {
   "id": "uffizi",
   "sede": "Galería Uffizi",
   "compra_oficial": "https://tickets.uffizi.it/",
   "estado": "parcial",
   "venta_desde": "2026-12-14",
   "venta_regla": "fecha",
   "venta_fuente": "https://www.uffizi.it/en/notices/start-of-sales-for-2027-and-price-updates",
   "venta_consultado": "2026-12-23",
   "horario": {
    "lun": null
   }
  },
  {
   "id": "accademia",
   "sede": "Galleria dell'Accademia (David)",
   "compra_oficial": "https://webshop.b-ticket.com/webshop/webticket/timeslot?tsproduction=4&language=en",
   "estado": "parcial",
   "venta_regla": "no_publica",
   "venta_fuente": "https://www.galleriaaccademiafirenze.it/en/tickets/",
   "venta_consultado": "2026-12-23",
   "horario": {
    "lun": null
   }
  },
  {
   "id": "novecento",
   "sede": "Museo Novecento (Florencia)",
   "compra_oficial": "https://ticketsmuseums.comune.fi.it/3_museo-novecento/",
   "estado": "oficial",
   "venta_regla": "no_publica",
   "venta_fuente": "https://www.museonovecento.it/en/visita/",
   "venta_consultado": "2026-12-23",
   "horario": {
    "jue": null
   }
  },
  {
   "id": "pitti_boboli",
   "sede": "Palazzo Pitti y Jardines de Boboli",
   "compra_oficial": "https://tickets.uffizi.it/",
   "estado": "parcial",
   "venta_desde": "2026-12-14",
   "venta_regla": "fecha",
   "venta_fuente": "https://www.uffizi.it/en/notices/start-of-sales-for-2027-and-price-updates",
   "venta_consultado": "2026-12-23",
   "horario": {
    "lun": null
   }
  },
  {
   "id": "duomo_siena",
   "sede": "Duomo de Siena (complejo, pase OPA SI)",
   "compra_oficial": "https://operalaboratori.vivaticket.it/it/event/duomo-di-siena-no-pav/163947?idt=2589",
   "estado": "oficial",
   "venta_regla": "no_publica",
   "venta_fuente": "https://www.operaduomo.siena.it/en/",
   "venta_consultado": "2026-12-23"
  },
  {
   "id": "biennale",
   "sede": "Bienal de Venecia (Giardini y Arsenale)",
   "compra_oficial": "https://labiennale.vivaticket.it/en/tour/biennale-architettura/5200",
   "estado": "oficial",
   "venta_desde": "2026-12-01",
   "venta_regla": "fecha",
   "venta_fuente": "https://www.labiennale.org/en/architecture/2027",
   "venta_consultado": "2026-12-23",
   "horario": {
    "lun": null
   }
  },
  {
   "id": "basilica_san_marco",
   "sede": "Basílica de San Marcos",
   "compra_oficial": "https://tickets.basilicasanmarco.it/it/negozio#/it/acquista?skugroup_id=2524",
   "estado": "parcial",
   "venta_regla": "no_publica",
   "venta_fuente": "https://www.basilicasanmarco.it/",
   "venta_consultado": "2026-12-23"
  },
  {
   "id": "guggenheim",
   "sede": "Colección Peggy Guggenheim",
   "compra_oficial": "https://ticket.guggenheim-venice.it/en/eventi/entranceticket/",
   "estado": "oficial",
   "venta_regla": "no_publica",
   "venta_fuente": "https://www.guggenheim-venice.it/en/visit/",
   "venta_consultado": "2026-12-23",
   "horario": {
    "mar": null
   }
  },
  {
   "id": "palazzo_ducale",
   "sede": "Palacio Ducal (MUVE)",
   "compra_oficial": "https://muve.vivaticket.it/en/tour/palazzo-ducale/2478",
   "estado": "parcial",
   "venta_regla": "no_publica",
   "venta_fuente": "https://palazzoducale.visitmuve.it/en/visitor-information/",
   "venta_consultado": "2026-12-23"
  },
  {
   "id": "punta_dogana",
   "sede": "Punta della Dogana (Pinault Collection)",
   "compra_oficial": "https://biglietteria-palazzograssi.pinaultcollection.com/m/palazzo-grassi-venezia",
   "estado": "no confirmado",
   "venta_regla": "no_publica",
   "venta_fuente": "https://www.pinaultcollection.com/palazzograssi/en/practical-info",
   "venta_consultado": "2026-12-23"
  }
 ]
};
export const GMAIL_GS = "// GENERADO por sincronizar_gmail_reservas.sh desde reservas_jsonld.js y gmail_reservas_ciclo.gs. No editar a mano.\n// Lectura de reservas en JSON-LD y Microdata (schema.org) de correos de confirmación. Lógica pura, sin DOM ni red:\n// sirve igual en Apps Script (V8), Deno y node. Copiar tal cual al proyecto de Apps Script si hace falta.\n// Tipos: LodgingReservation, TrainReservation, FlightReservation, EventReservation, FoodEstablishmentReservation.\n// Salida: lista de reservas con la forma que ya usa agente/correo (tipo, nombre, ciudad, direccion,\n// fecha_inicio, fecha_fin, hora, hora_llegada, origen, destino, medio, confirmacion, costo, moneda).\n\nconst TIPOS = ['LodgingReservation', 'TrainReservation', 'BusReservation', 'FlightReservation', 'EventReservation', 'FoodEstablishmentReservation'];\n\nconst desescapar = s => String(s)\n  .replace(/&quot;/g, '\"').replace(/&#0?39;|&apos;/g, \"'\").replace(/&lt;/g, '<').replace(/&gt;/g, '>')\n  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))\n  .replace(/&#(\\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&');\n\n// Todos los objetos JSON-LD de un HTML (arreglos y @graph aplanados). Bloques inválidos se ignoran.\nfunction extraerJsonLd(html) {\n  const salida = [];\n  const re = /<script\\b[^>]*type\\s*=\\s*[\"']?application\\/ld\\+json[\"']?[^>]*>([\\s\\S]*?)<\\/script>/gi;\n  let m;\n  while ((m = re.exec(String(html || '')))) {\n    let t = m[1].trim().replace(/^<!--/, '').replace(/-->$/, '').replace(/^\\/\\*<!\\[CDATA\\[\\*\\//, '').replace(/\\/\\*\\]\\]>\\*\\/$/, '').trim();\n    let v; try { v = JSON.parse(t); } catch { try { v = JSON.parse(desescapar(t)); } catch { continue; } }\n    aplanar(v, salida);\n  }\n  return salida;\n}\nfunction aplanar(v, out) {\n  if (Array.isArray(v)) { for (const x of v) aplanar(x, out); return; }\n  if (!v || typeof v !== 'object') return;\n  if (Array.isArray(v['@graph'])) aplanar(v['@graph'], out);\n  out.push(v);\n}\n\nconst tipoDe = o => [].concat(o?.['@type'] || []).map(t => String(t).replace(/^.*[/:]/, '')).find(t => TIPOS.includes(t)) || null;\nconst txt = v => { if (Array.isArray(v)) return txt(v[0]); if (v == null) return null; if (typeof v === 'string') return v.trim() || null; if (typeof v === 'number') return String(v); return txt(v.name ?? v['@value'] ?? null); };\n// Fecha y hora locales de un ISO. Con zona explícita distinta de UTC (+02:00, -04:00) la hora es la escrita (hora local del lugar).\n// Con «Z» o +00:00 no hay hora local escrita: se pasa a hora de Roma (CET/CEST), que es la del viaje. Sin zona, tal cual.\nconst ultDom = (y, m0) => { const u = new Date(Date.UTC(y, m0 + 1, 0)).getUTCDate(); return u - new Date(Date.UTC(y, m0, u)).getUTCDay(); };\nconst verano = ms => { const y = new Date(ms).getUTCFullYear(); return ms >= Date.UTC(y, 2, ultDom(y, 2), 1) && ms < Date.UTC(y, 9, ultDom(y, 9), 1); };\nfunction parteLocal(s) {\n  const m = String(s || '').trim().match(/^(\\d{4})-(\\d{2})-(\\d{2})(?:[T ](\\d{2}):(\\d{2})(?::\\d{2}(?:\\.\\d+)?)?\\s*(Z|[+-]\\d{2}:?\\d{2})?)?/i);\n  if (!m) return { fecha: null, hora: null };\n  const f = `${m[1]}-${m[2]}-${m[3]}`;\n  if (m[4] == null) return { fecha: f, hora: null };\n  if (m[6] && /^(z|[+-]00:?00)$/i.test(m[6])) {\n    const ms = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]), r = new Date(ms + (verano(ms) ? 2 : 1) * 3600e3), p = n => String(n).padStart(2, '0');\n    return { fecha: `${r.getUTCFullYear()}-${p(r.getUTCMonth() + 1)}-${p(r.getUTCDate())}`, hora: p(r.getUTCHours()) + ':' + p(r.getUTCMinutes()) };\n  }\n  return { fecha: f, hora: m[4] + ':' + m[5] };\n}\nconst fechaDe = s => parteLocal(s).fecha;\nconst horaDe = s => parteLocal(s).hora;\n// Microdata repite propiedades como arreglo; para lo que no son pasajeros se toma la primera.\nconst plano = o => { if (!o || typeof o !== 'object' || Array.isArray(o)) return Array.isArray(o) ? plano(o[0]) : o; const c = { ...o }; for (const k of Object.keys(c)) if (Array.isArray(c[k]) && k !== 'underName' && k !== 'reservedTicket') c[k] = c[k][0]; return c; };\nconst hash = t => { let h = 2166136261; for (const ch of String(t)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); };\nfunction direccionDe(a) {\n  a = plano(a);\n  if (!a) return { direccion: null, ciudad: null };\n  if (typeof a === 'string') return { direccion: a.trim() || null, ciudad: null };\n  const ciudad = txt(a.addressLocality);\n  const direccion = [txt(a.streetAddress), txt(a.postalCode), ciudad, txt(a.addressCountry)].filter(Boolean).join(', ') || null;\n  return { direccion, ciudad };\n}\nfunction precioDe(o) {\n  const crudo = o.totalPrice ?? o.price ?? o.priceSpecification?.price ?? null;\n  const moneda = txt(o.priceCurrency ?? o.priceSpecification?.priceCurrency)?.toUpperCase() || null;\n  if (crudo == null || crudo === '') return { costo: null, moneda };\n  let s = String(crudo).replace(/[^\\d.,-]/g, '');\n  s = /,\\d{1,2}$/.test(s) ? s.replace(/\\./g, '').replace(',', '.') : s.replace(/,/g, '');\n  const n = Number(s);\n  return { costo: Number.isFinite(n) ? n : null, moneda };\n}\n\n// Una reserva schema.org → reserva normalizada, o null si no es de los tipos aceptados.\nfunction normalizarReserva(o) {\n  o = plano(o); const t = tipoDe(o); if (!t) return null;\n  const r = plano(o.reservationFor) || {};\n  const base = { confirmacion: txt(o.reservationNumber) || txt(o.reservationId) || null, ...precioDe(o), fuente: 'jsonld', estado: txt(o.reservationStatus)?.replace(/^.*\\//, '') || null };\n  if (/Cancelled/i.test(base.estado || '')) return { tipo: 'cancelada', ...base, nombre: txt(r.name) };\n  if (t === 'LodgingReservation') {\n    const dir = direccionDe(r.address);\n    const ini = o.checkinTime || o.checkinDate || o.startDate, fin = o.checkoutTime || o.checkoutDate || o.endDate;\n    return { tipo: 'hotel', ...base, nombre: txt(r.name), ciudad: dir.ciudad, direccion: dir.direccion, fecha_inicio: fechaDe(ini), fecha_fin: fechaDe(fin), hora: horaDe(ini), hora_llegada: horaDe(fin) };\n  }\n  if (t === 'TrainReservation' || t === 'BusReservation') {\n    const sal = r.departureStation || r.departureBusStop, lle = r.arrivalStation || r.arrivalBusStop;\n    const medio = [txt(r.provider) || txt(r.trainName), txt(r.trainNumber) || txt(r.busNumber)].filter(Boolean).join(' ') || (t === 'BusReservation' ? 'bus' : 'tren');\n    const bil = plano(o.reservedTicket) || {}, ticket = txt(bil.ticketNumber) || txt(o.ticketNumber), asiento = txt(plano(bil.ticketedSeat)?.seatNumber), quien = txt(bil.underName) || txt(o.underName);\n    const pas = { boleto: ticket && base.confirmacion ? base.confirmacion + '/' + ticket : null, asiento: asiento || null, pasajero_id: quien ? hash(quien) : null };\n    return { tipo: 'traslado', ...base, ...pas, origen: txt(sal), destino: txt(lle), fecha_inicio: fechaDe(r.departureTime), fecha_fin: fechaDe(r.arrivalTime), hora: horaDe(r.departureTime), hora_llegada: horaDe(r.arrivalTime), medio };\n  }\n  if (t === 'FlightReservation') {\n    const ap = a => a ? (txt(a.iataCode) || txt(a)) : null;\n    const medio = ['vuelo', txt(r.airline?.iataCode) || txt(r.airline), txt(r.flightNumber)].filter(Boolean).join(' ');\n    return { tipo: 'traslado', ...base, origen: ap(r.departureAirport), destino: ap(r.arrivalAirport), fecha_inicio: fechaDe(r.departureTime), fecha_fin: fechaDe(r.arrivalTime), hora: horaDe(r.departureTime), hora_llegada: horaDe(r.arrivalTime), medio };\n  }\n  if (t === 'EventReservation') {\n    const loc = plano(r.location); const dir = direccionDe(loc?.address);\n    const ini = r.startDate || o.startTime;\n    return { tipo: 'entrada', ...base, nombre: txt(r.name), ciudad: dir.ciudad, direccion: dir.direccion || txt(loc), fecha_inicio: fechaDe(ini), fecha_fin: fechaDe(r.endDate), hora: horaDe(ini), personas: Number(o.numSeats ?? o.partySize) || null };\n  }\n  // FoodEstablishmentReservation\n  const dir = direccionDe(r.address);\n  return { tipo: 'restaurante', ...base, nombre: txt(r.name), ciudad: dir.ciudad, direccion: dir.direccion, fecha_inicio: fechaDe(o.startTime), fecha_fin: null, hora: horaDe(o.startTime), personas: Number(o.partySize) || null };\n}\n\n// Varios pasajeros en una misma reserva (arreglo de reservedTicket o de underName) → un objeto por pasajero.\nfunction porPasajero(o) {\n  for (const k of ['reservedTicket', 'underName']) if (Array.isArray(o[k]) && o[k].length > 1) return o[k].map(x => ({ ...o, reservedTicket: undefined, underName: undefined, [k]: x }));\n  return [o];\n}\n\n// Microdata (itemscope / itemtype / itemprop) → objetos con la misma forma que JSON-LD. Sin DOM: recorre las etiquetas.\n// Valor de una propiedad: content (meta), href, src, datetime o el texto. Las etiquetas mal cerradas se toleran.\nconst VACIAS = new Set(['meta', 'link', 'img', 'br', 'hr', 'input', 'source', 'area', 'base', 'col', 'wbr']);\nfunction extraerMicrodata(html) {\n  const out = [], pila = [], re = /<!--[\\s\\S]*?-->|<(\\/?)([a-zA-Z][\\w:-]*)((?:\"[^\"]*\"|'[^']*'|[^'\">])*)>|([^<]+)/g;\n  const alcance = () => { for (let i = pila.length - 1; i >= 0; i--) if (pila[i].obj) return pila[i].obj; return null; };\n  const poner = (obj, nombres, v) => { for (const n of nombres) obj[n] = n in obj ? [].concat(obj[n], v) : v; };\n  const attrs = a => { const r = {}; a.replace(/([\\w:-]+)(?:\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s\"'>]+)))?/g, (_, k, x, y, z) => { r[k.toLowerCase()] = desescapar(x ?? y ?? z ?? ''); return ''; }); return r; };\n  const cuerpo = String(html || ''); let m;\n  while ((m = re.exec(cuerpo))) {\n    if (m[4] !== undefined) { for (const e of pila) if (e.texto !== undefined) e.texto += m[4]; continue; }\n    if (!m[2]) continue;\n    const tag = m[2].toLowerCase();\n    if (m[1]) { // cierre: sube hasta la etiqueta que se cierra\n      const k = pila.map(e => e.tag).lastIndexOf(tag); if (k < 0) continue;\n      while (pila.length > k) { const e = pila.pop(); if (e.nombres && e.texto !== undefined) poner(e.padre, e.nombres, e.texto.replace(/\\s+/g, ' ').trim()); }\n      continue;\n    }\n    if (tag === 'script' || tag === 'style') { const f = cuerpo.toLowerCase().indexOf('</' + tag, re.lastIndex); re.lastIndex = f < 0 ? cuerpo.length : f; continue; }\n    const a = attrs(m[3]), padre = alcance(), nombres = a.itemprop ? a.itemprop.split(/\\s+/).filter(Boolean) : null;\n    const e = { tag, nombres, padre };\n    if ('itemscope' in a) {\n      e.obj = {}; const tipo = (a.itemtype || '').split(/\\s+/)[0]; if (tipo) e.obj['@type'] = tipo.replace(/^.*[/#]/, '');\n      if (nombres && padre) poner(padre, nombres, e.obj); else if (!padre) out.push(e.obj);\n      e.nombres = null;\n    } else if (nombres && padre) {\n      const directo = tag === 'meta' ? a.content : (tag === 'a' || tag === 'link' || tag === 'area') ? a.href : (tag === 'img' || tag === 'source') ? a.src : tag === 'time' ? a.datetime : undefined;\n      const v = a.content ?? directo;\n      if (v !== undefined && (VACIAS.has(tag) || a.content !== undefined || tag === 'time')) { poner(padre, nombres, v.trim()); e.nombres = null; } else e.texto = '';\n    }\n    if (!VACIAS.has(tag) && !/\\/\\s*$/.test(m[3])) pila.push(e);\n  }\n  return out;\n}\n\n// Todo junto: HTML del correo → reservas normalizadas, sin duplicados y sin las sin fecha de inicio.\nfunction reservasDeHtml(html) {\n  const vistas = new Set(), out = [];\n  for (const o0 of [...extraerJsonLd(html), ...extraerMicrodata(html)]) for (const o of porPasajero(plano(o0))) {\n    const r = normalizarReserva(o); if (!r) continue;\n    const k = [r.tipo, r.confirmacion, r.boleto, r.asiento, r.pasajero_id, r.nombre, r.origen, r.destino, r.fecha_inicio, r.hora].join('|');\n    if (vistas.has(k)) continue; vistas.add(k); out.push(r);\n  }\n  return out;\n}\n// ---------------------------------------------------------------------------------------------------------------\n// Ciclo de reservas (activador). Corre en TU cuenta de Gmail (Apps Script); nada sale de ahí salvo lo que se manda a ingest.\n// Cada 10 minutos busca correos de confirmación NUEVOS, los lee con reservasDeHtml (JSON-LD y Microdata, sin modelo ni costo)\n// y manda {id, reservas[]} a /ingest/reserva. Si el correo no trae marcado, manda {id, texto}: el servidor lo lee con un modelo y lo deja\n// «por confirmar» en la app (nunca directo al plan).\n// [ronda 5] Estado POR MENSAJE y POR LOTE (propiedad RESERVAS_ESTADO): cada mensaje avanza lote a lote; un lote cuenta solo con guardado:true del servidor.\n//   · Un hilo recibe «Insieme-reservas» (listo) solo cuando TODOS sus mensajes quedaron confirmados.\n//   · Un mensaje que acumula MAX_INTENTOS_RESERVA fallos, o que el servidor rechaza (descartado:true), pasa a «revisar»: el hilo recibe la etiqueta\n//     visible «Insieme-revisar» y ese mensaje deja de mandarse. Los demás mensajes del hilo siguen su curso, sin tocarse.\n//   · Reingreso definido: si quitas la etiqueta «Insieme-revisar» del hilo, sus mensajes en «revisar» vuelven a pendiente con cero intentos.\n// Propiedades del script:\n//   RESERVAS = https://<proyecto>.supabase.co/functions/v1/ingest/reserva   (SIN query; con «?» o «#» no se envía y se registra el error)\n//   SECRETO_RESERVAS = credencial con alcance «reservas» (cabecera Authorization)\n//   CONSULTA_RESERVAS = (opcional) otra búsqueda de Gmail; si la cambias, deja el «-label:Insieme-reservas» al final\n// Activador: reservasNuevas, cada 10 minutos.\nvar ETIQUETA_RESERVAS = 'Insieme-reservas';\nvar ETIQUETA_REVISAR = 'Insieme-revisar'; // de primer nivel: visible y NO excluida de la búsqueda (los demás mensajes del hilo siguen)\n// [vigía 22-dic-2026] Aerolíneas y avisos de CAMBIO (horario, retraso, cancelación), no solo confirmaciones: un vuelo movido que ya está\n// en el viaje llega a la app como «Cambió» (antes / ahora) en la bandeja; nada se cambia solo.\nvar REMITENTES_RESERVAS = ['booking.com', 'airbnb.com', 'trenitalia.com', 'trenitalia.it', 'italotreno.it', 'italotreno.com', 'hotels.com', 'expedia.com', 'getyourguide.com', 'tiqets.com',\n  'airfrance.com', 'airfrance.fr', 'klm.com', 'delta.com', 'aircanada.com', 'aircanada.ca', 'lufthansa.com', 'aeromexico.com', 'latam.com', 'latamairlines.com',\n  'skyairline.com', 'jetsmart.com', 'ita-airways.com', 'iberia.com', 'united.com', 'aa.com', 'volaris.com', 'vivaaerobus.com'];\nvar ASUNTOS_RESERVAS = ['confirmación', 'confirmacion', 'confirmation', 'confirmed', 'conferma', 'prenotazione', 'booking', 'reserva', 'biglietto', 'ticket',\n  'cambio', 'cambios', 'modificación', 'modificacion', 'change', 'changed', 'changes', 'schedule', 'horario', 'itinerario', 'itinerary', 'retraso', 'delay', 'delayed',\n  'cancelación', 'cancelacion', 'cancelado', 'cancelled', 'canceled', 'modification', 'changement', 'retard', 'annulation', 'variazione', 'ritardo', 'cancellato', 'vuelo', 'flight', 'vol', 'volo'];\nvar CONSULTA_RESERVAS_BASE = '(label:Insieme OR (from:(' + REMITENTES_RESERVAS.join(' OR ') + ') subject:(' + ASUNTOS_RESERVAS.join(' OR ') + '))) newer_than:60d -label:' + ETIQUETA_RESERVAS;\nvar MAX_INTENTOS_RESERVA = 5;\nvar LOTE_RESERVAS = 20;\n\n// La URL de destino se reconstruye desde origen + ruta; con query, fragmento o usuario es un error de configuración: se registra y no se envía (null).\nfunction urlDestinoReservas(url) {\n  const m = String(url == null ? '' : url).trim().match(/^(https:\\/\\/[A-Za-z0-9.-]+(?::\\d{1,5})?)(\\/[A-Za-z0-9._~\\/-]*)?$/);\n  if (!m) { console.error('Configuración: la URL de RESERVAS debe ser https://host/ruta, sin query («?»), fragmento ni usuario. No se envía nada.'); return null; }\n  return m[1] + (m[2] || '');\n}\nfunction cabeceraReservas() { return { Authorization: 'Bearer ' + PropertiesService.getScriptProperties().getProperty('SECRETO_RESERVAS') }; }\n\n// Un envío → 'ok' (guardado:true), 'rechazo' (descartado:true: el servidor no lo tomará nunca así) o 'fallo' (red, 5xx, respuesta rara: se reintenta).\nfunction enviarReserva(destino, cuerpo) {\n  let r = null;\n  try { r = UrlFetchApp.fetch(destino, { method: 'post', followRedirects: false, contentType: 'application/json', muteHttpExceptions: true, headers: cabeceraReservas(), payload: JSON.stringify(cuerpo) }); } catch (e) { return 'fallo'; }\n  let j = null;\n  try { j = JSON.parse(r.getContentText()); } catch (e) { return 'fallo'; }\n  if (j && j.guardado === true) return 'ok';\n  if (j && j.descartado === true) return 'rechazo';\n  return 'fallo';\n}\n\n// Lógica de UN mensaje, separada de Gmail para probarla. est = {lote, n, e}; la modifica y devuelve el estado final: 'listo', 'pendiente' o 'revisar'.\nfunction procesarMensajeReserva(m, destino, est) {\n  const id = 'gmail-' + m.getId();\n  let reservas = [];\n  try { reservas = reservasDeHtml(m.getBody()); } catch (e) { reservas = []; }\n  const lotes = [];\n  if (reservas.length) for (let i = 0; i < reservas.length; i += LOTE_RESERVAS) lotes.push({ id: id, desde: i, reservas: reservas.slice(i, i + LOTE_RESERVAS) });\n  else lotes.push({ id: id, texto: 'Subject: ' + m.getSubject() + '\\n' + m.getPlainBody().slice(0, 15000) });\n  while ((est.lote || 0) < lotes.length) {\n    const res = enviarReserva(destino, lotes[est.lote || 0]);\n    if (res === 'ok') { est.lote = (est.lote || 0) + 1; est.n = 0; continue; } // ese lote ya está confirmado: un reintento empieza en el siguiente\n    if (res === 'rechazo') { est.e = 'revisar'; return 'revisar'; }\n    est.n = (est.n || 0) + 1;\n    if (est.n >= MAX_INTENTOS_RESERVA) { est.e = 'revisar'; return 'revisar'; }\n    est.e = 'pendiente'; return 'pendiente';\n  }\n  est.e = 'listo'; return 'listo';\n}\n\nfunction reservasNuevas() {\n  const inicio = Date.now(), p = PropertiesService.getScriptProperties();\n  if (!p.getProperty('RESERVAS') || !p.getProperty('SECRETO_RESERVAS')) throw new Error('RESERVAS or SECRETO_RESERVAS is missing from the script properties');\n  const destino = urlDestinoReservas(p.getProperty('RESERVAS'));\n  if (!destino) return; // error de configuración ya registrado: nada sale, nada cambia de estado\n  const consulta = p.getProperty('CONSULTA_RESERVAS') || CONSULTA_RESERVAS_BASE;\n  const estado = JSON.parse(p.getProperty('RESERVAS_ESTADO') || '{}');\n  const etiqueta = function (n) { return GmailApp.getUserLabelByName(n) || GmailApp.createLabel(n); };\n  for (const h of GmailApp.search(consulta, 0, 50)) {\n    if (Date.now() - inicio > 4.5 * 60 * 1000) break; // Apps Script corta a los 6 min; lo que falte sigue en el siguiente ciclo (el estado ya está guardado)\n    const conRevisar = (h.getLabels ? h.getLabels() : []).some(function (l) { return (l.getName ? l.getName() : String(l)) === ETIQUETA_REVISAR; });\n    let todosListos = true, hayRevisar = false;\n    for (const m of h.getMessages()) {\n      if (m.isInTrash()) continue;\n      const id = 'gmail-' + m.getId();\n      const est = estado[id] || (estado[id] = { lote: 0, n: 0, e: 'pendiente' });\n      if (est.e === 'revisar' && !conRevisar && est.etiquetado) { est.e = 'pendiente'; est.n = 0; delete est.etiquetado; } // la persona quitó la etiqueta: reingreso\n      let e = est.e;\n      if (e !== 'listo' && e !== 'revisar') e = procesarMensajeReserva(m, destino, est);\n      if (e === 'revisar') hayRevisar = true;\n      if (e !== 'listo') todosListos = false;\n      p.setProperty('RESERVAS_ESTADO', JSON.stringify(estado)); // tras cada mensaje: un corte a mitad de ciclo no pierde el progreso por lote\n    }\n    if (hayRevisar && !conRevisar) { h.addLabel(etiqueta(ETIQUETA_REVISAR)); for (const m of h.getMessages()) { const x = estado['gmail-' + m.getId()]; if (x && x.e === 'revisar') x.etiquetado = true; } }\n    if (todosListos) h.addLabel(etiqueta(ETIQUETA_RESERVAS));\n  }\n  // Se conservan siempre los pendientes y los de «revisar»; de los listos, los 150 más recientes (el hilo listo ya no aparece en la búsqueda).\n  const ids = Object.keys(estado), listos = ids.filter(function (k) { return estado[k].e === 'listo'; });\n  for (const k of listos.slice(0, Math.max(0, listos.length - 150))) delete estado[k];\n  p.setProperty('RESERVAS_ESTADO', JSON.stringify(estado));\n}\n";
