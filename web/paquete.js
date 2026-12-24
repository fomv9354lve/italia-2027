// Configuración: TODO lo que la app sabe del lugar (nombres, hora local, dinero, teléfonos, ciudades, sedes, textos con el país y módulos
// encendidos). El resto del código lee de aquí y no nombra ningún lugar.
// Es público: sin fechas del viaje, sin nombres de personas, sin datos de reservas. Las fechas y el itinerario salen de la base, tras el login.

export const PAQUETE = {
  titulo: 'Italia',
  app: 'Insieme',
  dias: 16,
  zona: 'Europe/Rome',
  desfases: [2, 1], // horas sobre UTC que puede tener esa zona, la mayor primero (verano, invierno)
  // Textos que nombran el lugar, siempre [inglés, español].
  txt: {
    hora: ['Italy time', 'Hora de Italia'],
    hora_de: ['Italy time', 'hora de Italia'],
    hora_corta: ['Rome time', 'hora de Roma'],
    antes_de_llegar: ['you have not arrived in Italy yet that day', 'ese día todavía no llegan a Italia'],
    ej_ver: ['E.g. the Sistine Chapel, a sunset in Florence', 'Ej. la Capilla Sixtina, un atardecer en Florencia'],
    ej_asistente: ['“tomorrow at 7 dinner at Roscioli, already booked” or “where can we watch the sunset in Florence?”', '“mañana a las 7 cena en Roscioli, ya reservada” o “¿dónde vemos el atardecer en Florencia?”'],
    ej_comercio: ['E.g. Trattoria da Enzo', 'Ej. Trattoria da Enzo'],
    demo_cena: ['Cena en una trattoria de ejemplo', 'Trattoria de ejemplo'], // actividad y lugar de la propuesta de ejemplo en ?demo
    ej_gustos: ['E.g. cacio e pepe, Neapolitan pizza', 'Ej. cacio e pepe, pizza napolitana'],
  },
  // Dinero: la base en la que se suma todo (las columnas *_eur guardan la base) y las monedas que se pueden capturar, en el orden de los menús.
  dinero: {
    base: 'EUR', otras: ['CAD', 'MXN', 'USD'], captura: ['EUR', 'MXN', 'CAD', 'USD'], perfil: ['EUR', 'CAD', 'MXN', 'USD'],
    simbolo: '€', en_palabras: ['euros', 'euros'], centavo: ['one cent in euros', 'un centavo de euro'],
    monto_max: 100000, costo_max: 100000, presupuesto_max: 1000000,
    cotiza: null, // función propia (moneda, día, viaje) => { tc, fecha, fuente } cuando la fuente europea no da esa moneda
    formato: null, // función propia (n, moneda, idioma) => texto; sin ella, la de app.js
  },
  telefono: { prefijo: '+39', corto: 4 },
  emergencias: {
    titulo: ['Emergencies in Italy:', 'Emergencias en Italia:'], numeros: [['112', ['police, fire and ambulance; free, even without a SIM.', 'policía, bomberos y ambulancia; gratis, aun sin SIM.']]],
    fuente: 'https://www.salute.gov.it/new/it/tema/112-118-e-pronto-soccorso/numero-unico-europeo-le-emergenze-nue-112/', fuente_de: ['(Italian Ministry of Health)', '(Ministerio de Salud de Italia)'],
  },
  buscar: { pais: 'Italia', recuadro: [6.6, 35.4, 18.6, 47.1] }, // oeste, sur, este, norte
  // Módulos encendidos.
  modulos: { votos: true, acuerdos: true, comida_vegetariana: true, hoteles_por_ciudad: true, guias: true, transporte: true, conexiones: true, recomendaciones: true, clima: true, reencuentro: true, mapa: true, compromiso: true, pantallas_comunes: true },
  tablas_apagadas: [], tablas_propias: [], solo_mias: [], // tablas que no se leen, tablas que se leen además de las comunes, y tablas donde cada quien ve solo su fila
  piel: {
    opciones: ['Olivetti', 'Memphis', 'Italia'], omision: 'Memphis', propia: 'Italia', proxima: ['Italia, coming soon', 'Italia, próximamente'],
    clases: { Olivetti: ['olivetti', 'piel-olivetti'], Memphis: [], Italia: ['olivetti', 'piel-italia'] },
  },
};

// Punto y temperatura típica de cada ciudad, para el clima del día.
export const COORD = { Roma: [41.9, 12.5, 23], 'Nápoles': [40.85, 14.27, 23], Pompeya: [40.75, 14.49, 23], Florencia: [43.77, 11.25, 24], Siena: [43.32, 11.33, 22], 'San Gimignano': [43.47, 11.04, 22], Venecia: [45.44, 12.33, 21] };

// De qué ciudad es la tarifa de taxi que rige en cada una.
export const CIUDAD_TAXI = { Roma: 'Roma', 'Nápoles': 'Nápoles', Pompeya: 'Nápoles', Florencia: 'Florencia', Siena: 'Florencia', 'San Gimignano': 'Florencia', Venecia: 'Venecia' };

// Tarifa oficial de taxi por ciudad: salida, corrida mínima y euros por km (Nápoles: 0.05 EUR cada 42 m). Venecia no tiene taxi de calle.
export const TARIFA_TAXI = tm => ({ Roma: { s: tm.salida_dia_laboral_6_22h, min: tm.corrida_minima, km: tm.por_km_T1 }, 'Nápoles': { s: tm.salida_dia_laboral_6_22h, min: tm.corrida_minima, km: 0.05 / 0.042 }, Florencia: { s: tm.salida_laboral, min: tm.corrida_minima_laboral, km: tm.por_km_primeras_dos_fajas } });

// Aeropuertos con tarifa fija de taxi al centro (la cifra y su fuente oficial viven en datos/transporte_oficial.json; aquí solo se reconoce el tramo).
// `centro` y `radioKm` aproximan «dentro de las Murallas Aurelianas».
export const AEROPUERTOS = { Roma: { centro: [41.8986, 12.4769], radioKm: 2.8, lista: [
  { pos: [41.7999, 12.2462], fija: /^Fiumicino a cualquier punto dentro de las Murallas/, tren: true },
  { pos: [41.7994, 12.5949], fija: /^Ciampino a cualquier punto dentro de las Murallas/ }] } };

// Un mismo horario los siete días (para la muestra del buscador).
export const HORARIO_TODOS = h => Object.fromEntries(['dom', 'lun', 'mar', 'mie', 'jue', 'vie', 'sab'].map(d => [d, h]));

// Muestra del buscador en ?demo: lugares públicos.
export const DEMO_LUGARES = [
  { id: 'demo-roscioli', ciudad: 'Roma', nombre: 'Roscioli Salumeria con Cucina', s: { en: 'Deli, wine bar and trattoria', es: 'Salumería, vinoteca y trattoria' }, direccion: 'Via dei Giubbonari 21, 00186 Roma', tel: '+39 06 687 5287', web: 'https://salumeriaroscioli.com', google: 4.6, google_n: 12840, precio_nivel: 3, horario: HORARIO_TODOS([['12:30', '15:30'], ['19:30', '23:30']]), lat: 41.8935, lng: 12.4733 },
  { id: 'demo-clemente', ciudad: 'Roma', nombre: 'Basilica di San Clemente', s: { en: 'Three-level basilica, 8 min on foot', es: 'Basílica de tres niveles, a 8 min a pie' }, direccion: 'Via Labicana 95, 00184 Roma', tel: '+39 06 774 0021', web: 'https://basilicasanclemente.com', google: 4.7, google_n: 21310, precio_nivel: 1, horario: HORARIO_TODOS([['09:00', '12:30'], ['15:00', '18:00']]), lat: 41.8893, lng: 12.4977 },
  { id: 'demo-giolitti', ciudad: 'Roma', nombre: 'Giolitti', s: { en: 'Historic gelato shop since 1900', es: 'Heladería histórica desde 1900' }, direccion: 'Via degli Uffici del Vicario 40, 00186 Roma', tel: '+39 06 699 1243', web: 'https://giolitti.it', google: 4.3, google_n: 30570, precio_nivel: 1, horario: HORARIO_TODOS([['07:00', '24:00']]), lat: 41.9005, lng: 12.4803 },
  // Ola 1 (D02): lugares públicos reales de varias ciudades del viaje de ejemplo, para probar resultado, vacío, ambiguo y cambio de ciudad. Sin horarios, teléfonos ni precios: solo nombre, tipo, dirección y punto en el mapa.
  { id: 'demo-pantheon', ciudad: 'Roma', nombre: 'Pantheon', s: { en: 'Ancient Roman temple', es: 'Templo romano antiguo' }, direccion: 'Piazza della Rotonda, 00186 Roma', lat: 41.8986, lng: 12.4769 },
  { id: 'demo-montemartini', ciudad: 'Roma', nombre: 'Centrale Montemartini', s: { en: 'Museum in a former power plant', es: 'Museo en una antigua central eléctrica' }, direccion: 'Via Ostiense 106, 00154 Roma', lat: 41.8676, lng: 12.4778 },
  { id: 'demo-sanpietro', ciudad: 'Roma', nombre: 'Basilica di San Pietro', s: { en: 'Basilica', es: 'Basílica' }, direccion: 'Piazza San Pietro, 00120 Città del Vaticano', lat: 41.9022, lng: 12.4539 },
  { id: 'demo-uffizi', ciudad: 'Florencia', nombre: 'Galleria degli Uffizi', s: { en: 'Art museum', es: 'Museo de arte' }, direccion: 'Piazzale degli Uffizi 6, 50122 Firenze', lat: 43.7678, lng: 11.2553 },
  { id: 'demo-duomo-firenze', ciudad: 'Florencia', nombre: 'Duomo di Firenze', s: { en: 'Cathedral (Santa Maria del Fiore)', es: 'Catedral (Santa Maria del Fiore)' }, direccion: 'Piazza del Duomo, 50122 Firenze', lat: 43.7731, lng: 11.2560 },
  { id: 'demo-pontevecchio', ciudad: 'Florencia', nombre: 'Ponte Vecchio', s: { en: 'Medieval bridge', es: 'Puente medieval' }, direccion: 'Ponte Vecchio, 50125 Firenze', lat: 43.7680, lng: 11.2531 },
  { id: 'demo-duomo-siena', ciudad: 'Siena', nombre: 'Duomo di Siena', s: { en: 'Cathedral', es: 'Catedral' }, direccion: 'Piazza del Duomo 8, 53100 Siena', lat: 43.3173, lng: 11.3286 },
  { id: 'demo-campo', ciudad: 'Siena', nombre: 'Piazza del Campo', s: { en: 'Main square', es: 'Plaza principal' }, direccion: 'Piazza del Campo, 53100 Siena', lat: 43.3186, lng: 11.3314 },
  { id: 'demo-collegiata', ciudad: 'San Gimignano', nombre: 'Collegiata di San Gimignano', s: { en: 'Collegiate church', es: 'Colegiata' }, direccion: 'Piazza del Duomo, 53037 San Gimignano', lat: 43.4677, lng: 11.0432 },
  { id: 'demo-accademia', ciudad: 'Venecia', nombre: "Gallerie dell'Accademia", s: { en: 'Art museum', es: 'Museo de arte' }, direccion: 'Campo della Carità, Dorsoduro 1050, 30123 Venezia', lat: 45.4310, lng: 12.3283 },
  { id: 'demo-sanmarco', ciudad: 'Venecia', nombre: 'Basilica di San Marco', s: { en: 'Basilica', es: 'Basílica' }, direccion: 'Piazza San Marco, 30124 Venezia', lat: 45.4345, lng: 12.3397 },
];

// Muestra del buscador de hoteles en ?demo: inventados.
export const DEMO_HOTELES = [
  { id: 'demo-hotel-roma', nombre: 'Hotel Demo Roma', direccion: 'Via di Prova 1, 00184 Roma', web: 'https://hotel-demo.example/roma', lat: 41.8955, lng: 12.4823 },
  { id: 'demo-hotel-napoli', nombre: 'Hotel Demo Napoli', direccion: 'Via di Prova 2, 80133 Napoli', web: 'https://hotel-demo.example/napoli', lat: 40.8518, lng: 14.2681 }];

// Nombre de cada ciudad en la lengua del lugar: los sitios de reservas lo entienden mejor.
export const CIUDAD_LOCAL = { Roma: 'Roma', 'Nápoles': 'Napoli', Florencia: 'Firenze', Siena: 'Siena', Venecia: 'Venezia', 'San Gimignano': 'San Gimignano', Pompeya: 'Pompei' };

// Guía de transporte: lo que el archivo de datos trae solo en español, en inglés.
export const EN_T = {
  Roma: { pago: 'Tap&Go: pay with a contactless bank card at the metro gates and on buses, no ticket needed.', boletos: ['BIT (single, 100 min)', 'Rome 24 h', 'Rome 48 h', 'Rome 72 h', 'Integrated weekly CIS (7 days)'], aero: 'Leonardo Express to Roma Termini, direct, 32 min, 14 EUR (contactless, full fare). Regional train FL1 and buses: unofficial, not verified.', uber: 'In Italy Uber is usually limited to Uber Black (licensed NCC driver), not regular taxis. No official source; confirm in the app.', avisos: ['The fixed fares include surcharges and tolls. Ask for them before the ride starts.', 'The phone number 06 3570 is the cooperative\'s name; confirm the number you actually dial.', 'Fare table in force since May 21, 2026 (Rome city decision no. 157).'] },
  'Nápoles': { pago: 'Tap&Go: contactless Mastercard at the metro gates. On Busitalia Campania buses, contactless payment is on trial since July 8, 2026.', boletos: [], aero: 'No official train link found. Alibus and others: unofficial, not verified.', uber: 'Same as Rome: probably only Uber Black. No official source; confirm in the app.', avisos: ['Other operators charge 1.60 EUR from October 1, 2026; ANM and EAV kept their fare.', 'The fixed fares already include night, holiday, luggage and the airport surcharge. Ask for them at the start of the ride; the price is per vehicle.', 'The city does not publish radio taxi numbers: ask at a taxi rank or at the hotel.', 'City taxi table "in force since September 1, 2024"; the city page, read on December 10, 2026, still shows it as the current one.'] },
  Florencia: { pago: 'Contactless card payment: unofficial, not verified. SMS ticket available.', boletos: ['90-min ticket in Florence', 'Urban SMS ticket', 'Tram T2 from the airport, 90 min'], aero: 'No train; tram T2 to the center (see tickets). Vola in bus: unofficial, not verified.', uber: 'No official source; confirm in the app.', avisos: ['The 90-min fare is from the 2025 service charter; there are new fares since August 1, 2026 that could not be read. Confirm.', 'The T2 airport fare comes from the operator\'s English page and may be old.', 'Fixed fares do not include night, summer or luggage surcharges (1.20 EUR per piece).', 'City fare table in force since May 1, 2024; no 2026 table found, confirm. The taxi phone numbers come from a local guide, not an official source.'] },
  Venecia: { pago: 'Contactless card or phone: the validators accept it, according to AVM. Also at machines, in the official AVM Venezia app, at Venezia Unica points of sale and on board the vaporetto (by card terminal).', boletos: [], aero: 'No train. ACTV bus and Alilaguna: unofficial, not verified. The airport connects to the water terminal for the vaporetto and the water taxi.', uber: 'No official source; in Venice a taxi is either by water or at Piazzale Roma.', avisos: ['The 72 h pass at the youth price (6 to 29 years) needs a Rolling Venice card, 6 EUR.', 'The 1.50 EUR ticket does not work on the vaporetto. The 1.50 EUR single for the full network is only for Venezia Unica cardholders as "Carta Venezia" (residents).', 'The official water taxi fare table could not be read. Ask for a closed price before boarding.', 'The radio taxi number could not be read.'] }
};

// Trozos de tarifas que se traducen al inglés.
export const REEMP = [['Aeropuerto Vespucci', 'Vespucci airport'], ['Aeropuerto', 'Airport'], ['Estación', 'Station'], ['Estacion', 'Station'], ['cualquier punto dentro de las Murallas Aurelianas', 'any point inside the Aurelian Walls'], ['dentro de las Murallas Aurelianas', 'inside the Aurelian Walls'], ['por trayecto, en cualquiera de los dos sentidos', 'per ride, in either direction'], ['Tope Fiumicino con origen o destino dentro del GRA sin tarifa fija', 'Fiumicino cap, origin or destination inside the GRA, no fixed fare'], ['Extraurbana', 'Out of town'], ['solo ida, desde la ciudad', 'one way, from the city'], ['Parque Nacional del Vesubio', 'Vesuvius National Park'], ['Pompeya Scavi', 'Pompeii Scavi'], ['hoteles y destinos dentro del centro (área A)', 'hotels and places in the center (zone A)'], ['hoteles de', 'hotels in'], ['Área de renta de autos', 'Car rental area'], ['a centro', 'to the center'], [', día laboral', ', weekday'], ['día laboral', 'weekday'], ['mismo trayecto, festivo', 'same trip, holiday'], ['mismo trayecto, noche', 'same trip, night'], ['festivo', 'holiday'], ['estimado de terceros', 'third-party estimate'], ['según operador', 'per operator'], ['Taxi acuático', 'Water taxi'], ['Taxi terrestre fijo desde', 'Fixed land taxi from'], ['no oficial', 'unofficial'], [' a ', ' to ']];

// Operadores y apps que en los datos vienen solo en español.
export const EN_OP = { 'ANM (metro y buses urbanos) dentro del sistema Unico Campania': 'ANM (metro and city buses), part of the Unico Campania system', 'Autolinee Toscane (buses) y GEST (tranvía T1 y T2)': 'Autolinee Toscane (buses) and GEST (tram lines T1 and T2)', 'ACTV / AVM (vaporetto y buses), venta en Venezia Unica': 'ACTV / AVM (vaporetto and buses), sold at Venezia Unica', 'Apps de 4242 y 4390': 'Apps for 4242 and 4390' };

// Ciudades que solo traen guía de cómo llegar y moverse (sin aeropuerto ni taxi).
export const GUIA_CIUDADES = ['Pompeya', 'Siena', 'San Gimignano'];

// Orden de las guías de ciudad.
export const GUIA_ORDEN = ['Roma', 'Nápoles', 'Pompeya', 'Florencia', 'Siena', 'San Gimignano', 'Venecia'];

// Cómo se reconoce el medio en un texto libre, con los operadores del lugar.
export const MEDIO_RE = { tren: /\btren\b|\btrain\b|frecciar|italo|trenitalia|regionale/i, barco: /barco|\bboat\b|ferry|vaporetto|alilaguna|hidrofoil|hydrofoil/i };

// Operadores de tren del buscador de boletos: identificador, nombre y sitio oficial.
export const OPERADOR_TREN = { trenitalia: 'Trenitalia', italo: 'Italo' };

// Nombre de cada ciudad en la lengua del lugar, para reconocerla escrita así.
export const CIU_IT = { Roma: 'Roma', 'Nápoles': 'Napoli', Pompeya: 'Pompei', Florencia: 'Firenze', Venecia: 'Venezia' };

// Nombre en inglés de cada ciudad (si cambia).
export const CIU_EN = { Roma: 'Rome', 'Nápoles': 'Naples', Pompeya: 'Pompeii', Florencia: 'Florence', Venecia: 'Venice' };

// Textos que hablan de un traslado, con los operadores del lugar.
export const ES_TRASLADO = /\b(traslados?|transfers?)\b|→|\b(tren|train|treno|frecciarossa|italo|regionale|autob[uú]s|bus|ferry|traghetto|aliscafo|hydrofoil|coche|car|drive)\b[^.;]{0,30}?\b(a|al|hacia|to)\b/i;

// Centros y radio de captura (km). Pompeya y San Gimignano son chicos: radio corto para no comerse a Nápoles ni a Siena.
export const CENTROS = Object.freeze({
  Roma: { lat: 41.9, lng: 12.5, km: 25 },
  'Nápoles': { lat: 40.85, lng: 14.27, km: 15 },
  Pompeya: { lat: 40.75, lng: 14.49, km: 5 },
  Florencia: { lat: 43.77, lng: 11.25, km: 15 },
  Siena: { lat: 43.32, lng: 11.33, km: 10 },
  'San Gimignano': { lat: 43.47, lng: 11.04, km: 5 },
  Venecia: { lat: 45.44, lng: 12.33, km: 15 },
});

// Acento de cada ciudad: solo variables de la paleta (la piel decide el color real).
export const ACENTO = Object.freeze({ Roma: '--acento', 'Nápoles': '--acento-2', Pompeya: '--acento-2', Florencia: '--acento-3', Siena: '--acento-3', 'San Gimignano': '--acento-4', Venecia: '--acento-4' });

// Cuánto más larga que la línea recta es la caminata real (no calibrados; Venecia seguramente > 1.3).
export const FACTOR_CIUDAD = Object.freeze({ Roma: 1.3, 'Nápoles': 1.3, Pompeya: 1.3, Florencia: 1.3, Siena: 1.3, 'San Gimignano': 1.3, Venecia: 1.3 });

// Ciudades donde un estimado en línea recta se queda muy corto (puentes, canales): ensanche propio y la nota que lo explica.
export const ENSANCHE_CIUDAD = { clave: { Venecia: 'venecia' }, valores: { venecia: Object.freeze({ factor_max: 2, extra_min: 6 }) }, nota: { Venecia: ['In Venice, bridges and canals can make it take much longer than a straight line suggests.', 'En Venecia, los puentes y canales pueden hacerlo tardar mucho más de lo que sugiere la línea recta.'] } };

// Centros para acotar la búsqueda de lugares (la misma tabla que usa el servidor) y otras formas de escribir cada ciudad.
export const CENTROS_BUSCAR = { roma: [41.9028, 12.4964], napoles: [40.8518, 14.2681], pompeya: [40.7462, 14.4989], florencia: [43.7696, 11.2558], siena: [43.3188, 11.3308], 'san gimignano': [43.4677, 11.0432], venecia: [45.4408, 12.3155] };
export const ALIAS_BUSCAR = { rome: 'roma', naples: 'napoles', napoli: 'napoles', pompei: 'pompeya', pompeii: 'pompeya', florence: 'florencia', firenze: 'florencia', venice: 'venecia', venezia: 'venecia' };

// Sedes con entrada del lugar: cómo las nombra la gente (ver reservas_logica.js).
export const ALIAS_SEDE = {
  panteon: ['panteon', 'pantheon'], colosseo: ['coliseo', 'colosseo', 'colosseum', 'foro romano', 'palatino', 'palatine hill', 'anfiteatro flavio', 'flavian amphitheatre', 'flavian amphitheater', 'roman forum', 'foro romano y palatino'], castel_sant_angelo: ['sant angelo', 'castel sant angelo', 'castillo sant angelo', 'mausoleo di adriano', 'mausoleo de adriano', 'hadrian s mausoleum', 'mausoleum of hadrian'],
  maxxi: ['maxxi', 'museo maxxi', 'arti del xxi secolo', 'museum of 21st century arts'], borghese: ['borghese'], vaticano: ['museos vaticanos', 'vaticano', 'vatican museums', 'capilla sixtina', 'sistine chapel', 'musei vaticani', 'cappella sistina', 'stanze di raffaello', 'raphael rooms', 'estancias de rafael', 'salas de rafael', 'raphael s rooms'],
  mann: ['mann'], sansevero: ['sansevero', 'cristo velado', 'veiled christ', 'cristo velato'], pompeya: ['pompeya', 'pompeii', 'pompei', 'scavi di pompei'],
  duomo_cupola: ['brunelleschi', 'cupola', 'cupula', 'duomo de florencia', 'duomo di firenze', 'santa maria del fiore', 'duomo y piazza della signoria', 'florence duomo'], uffizi: ['uffizi'],
  accademia: ['accademia', 'academia', 'david de miguel angel', 'michelangelo s david', 'david di michelangelo'], novecento: ['novecento'], pitti_boboli: ['pitti', 'boboli'], duomo_siena: ['duomo de siena', 'duomo di siena', 'siena duomo', 'siena cathedral', 'catedral de siena', 'cattedrale di siena', 'opa si'],
  biennale: ['bienal', 'biennale'], basilica_san_marco: ['basilica de san marcos', 'basilica san marco', 'basilica di san marco', 'san marcos', "st mark's basilica", 'st marks basilica', 'saint mark s basilica', 'basilica of san marco', 'pala d oro'],
  guggenheim: ['guggenheim'], palazzo_ducale: ["doge's palace", 'doges palace', 'doge s palace', 'palais des doges'], punta_dogana: ['punta della dogana', 'punta dogana'],
};

export const CONCEPTOS = {
  museo: 'museo museos museum museums musei museu', arqueologico: 'arqueologico arqueologica arqueologia archaeological archaeology archeological archeologico archeologica archeologia', nacional: 'nacional national nazionale',
  napoles: 'napoles naples napoli', florencia: 'florencia florence firenze', siena: 'siena', venecia: 'venecia venice venezia', roma: 'roma rome', galeria: 'galeria galerias gallery galleries galleria',
  capilla: 'capilla chapel cappella', cupula: 'cupula dome cupola', catedral: 'catedral cathedral cattedrale duomo', palacio: 'palacio palace palazzo', castillo: 'castillo castle castel castello', basilica: 'basilica',
  san: 'san st saint santo', marcos: 'marcos marco mark marks', sant: 'sant', angelo: 'angelo', vaticano: 'vaticano vaticanos vatican vaticani', sixtina: 'sixtina sistine sistina', foro: 'foro forum', romano: 'romano roman',
  anfiteatro: 'anfiteatro amphitheatre amphitheater anfiteatro', flavio: 'flavio flavian flavia flavius', stanze: 'stanze estancias estancia salas sala rooms room stanza', raffaello: 'raffaello rafael raphael', mausoleo: 'mausoleo mausoleum', adriano: 'adriano hadrian hadrians', miguel: 'miguel michelangelo michelangelos',
  bienal: 'bienal biennale biennal', ducal: 'ducal ducale', doge: 'doge doges dogo dogos dogi', cristo: 'cristo christ', velado: 'velado veiled velato', academy: 'academy academia accademia', man: 'man', punta: 'punta', dogana: 'dogana', santa: 'santa', fiore: 'fiore', maria: 'maria',
};

export const NUCLEOS = {
  panteon: [['panteon']], colosseo: [['coliseo'], ['foro', 'romano'], ['anfiteatro', 'flavio']], castel_sant_angelo: [['sant', 'angelo'], ['mausoleo', 'adriano']], maxxi: [['maxxi']], borghese: [['borghese']],
  vaticano: [['vaticano'], ['sixtina'], ['stanze', 'raffaello']], mann: [['mann'], ['man', 'napoles'], ['museo', 'arqueologico', 'napoles'], ['museo', 'arqueologico', 'nacional', '@napoles'], ['arqueologico', 'nacional', '@napoles']],
  sansevero: [['sansevero'], ['cristo', 'velado']], pompeya: [['pompeya']], duomo_cupola: [['cupula'], ['brunelleschi'], ['catedral', 'florencia'], ['santa', 'maria', 'fiore'], ['catedral', '@florencia']], uffizi: [['uffizi']],
  accademia: [['accademia'], ['galeria', 'academy'], ['david', 'miguel']], novecento: [['novecento']], pitti_boboli: [['pitti'], ['boboli']], duomo_siena: [['catedral', 'siena'], ['catedral', '@siena'], ['piccolomini']], biennale: [['bienal']],
  basilica_san_marco: [['basilica', 'marcos'], ['san', 'marcos']], guggenheim: [['guggenheim']], palazzo_ducale: [['palacio', 'ducal', '@venecia'], ['doge', 'palacio']], punta_dogana: [['punta', 'dogana']],
};

export const SEDES_UNA_PALABRA = ['panteon pantheon', 'coliseo colosseum colosseo', 'pompeya pompeii pompei', 'uffizi', 'accademia academia', 'borghese', 'maxxi', 'mann', 'sansevero', 'novecento', 'pitti', 'boboli', 'guggenheim', 'brunelleschi', 'piccolomini'];

// Ciudades del viaje, sin acentos, para desempatar sedes de nombre genérico.
export const CIUDADES_VIAJE = ['napoles', 'florencia', 'siena', 'venecia', 'roma'];

// Ciudades que se visitan como excursión desde otra.
export const EXCURSIONES = { 'Nápoles': ['Pompeya'], Florencia: ['Siena', 'San Gimignano'] };

// Ciudad donde importa cuántos puentes hay del hotel a la llegada.
export const CIUDAD_CON_PUENTES = 'Venecia';

// Formas de escribir cada ciudad en una confirmación.
export const ALIAS_CIUDAD = { roma: ['roma', 'rome'], florencia: ['florencia', 'florence', 'firenze'], venecia: ['venecia', 'venice', 'venezia'], napoles: ['napoles', 'naples', 'napoli'], pompeya: ['pompeya', 'pompeii', 'pompei'], siena: ['siena'], 'san gimignano': ['san gimignano'] };
