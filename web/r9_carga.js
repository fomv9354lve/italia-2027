// Road to 9.0 · s_vuelta3b (T4, T9): lógica pura (sin DOM ni red) de lo que no se pudo cargar.
// Regla: «desconocido» no es «vacío». Una tabla que falló y no tiene copia previa no se pinta como «Todavía no hay…».
// Se prueba con Node (scripts/prueba_p9_vuelta3b.mjs).

import { PAQUETE } from './paquete.js';
const NOMBRES = {
  viaje: ['trip dates', 'fechas del viaje'], hoteles: ['hotels', 'hoteles'], traslados: ['transfers', 'traslados'], plan: ['day plans', 'planes de cada día'],
  pagos: ['payments', 'pagos'], presupuesto: ['budget', 'presupuesto'], tareas: ['tasks', 'tareas'], acuerdos: ['agreements', 'acuerdos'],
  slots: ['meals', 'comidas'], candidatas: ['meals', 'comidas'], votos: ['meals', 'comidas'], votos_enviados: ['meals', 'comidas'], lugares: ['places', 'lugares'],
  miembros: ['people', 'personas'], perfil: ['profile', 'perfil'], por_confirmar: ['bookings to confirm', 'reservas por confirmar'], evidencias: ['place checks', 'la verificación de los lugares'],
  sugerencias: ['suggestions', 'sugerencias'], posiciones: ['locations', 'ubicaciones'], entorno: ['surroundings', 'entorno'], ...PAQUETE.partes,
};
export const nombreParte = (t, en = false) => { const n = NOMBRES[t]; return n ? n[en ? 0 : 1] : String(t); };
// Nombres de las partes (sin repetir) de una lista de tablas.
export const partes = (ts, en = false) => [...new Set([...ts].map(t => nombreParte(t, en)))];
const lista = (xs, en) => xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + (en ? ' and ' : ' y ') + xs[xs.length - 1];

// De lo que falló, qué no tiene copia previa (sin copia) y qué sí (con copia). cargadas: Set de tablas con datos reales (servidor o copia).
// Tablas de apoyo: si no cargan no cambia ninguna cifra ni estado que se muestre, así que no entran en el aviso (siguen en FALLAS para releerse).
// s_vuelta7a: solo queda `entorno` (avisos del vigía: si falta, solo faltan esos avisos, y ningún texto de la app afirma que no los hay).
// `evidencias` (menú, platos, horario de Comer), `posiciones` (distancias de Comer) y `sugerencias` (su conteo en To do) dejaron de ser secundarias
// porque la pantalla afirmaba algo con ellas; ver DEPENDE_BLOQUE.
export const SECUNDARIAS = new Set(['entorno']);
// Una tabla que el servidor no tiene (404, PGRST205, 42P01) no es una carga fallida: no existe todavía en esa base.
export const tablaAusente = r => +r?.status === 404 || /PGRST205|42P01/.test(String(r?.error?.code || ''));
export function clasificarFallas(fallas, cargadas) {
  const sin = [], con = [];
  for (const t of fallas || []) if (!SECUNDARIAS.has(t)) (cargadas && cargadas.has(t) ? con : sin).push(t);
  return { sin, con };
}

// Qué tablas necesita cada pantalla para decir algo cierto. Las que no están aquí solo entran en el aviso general.
export const NUCLEO = {
  dia: ['viaje', 'plan'], falta: ['viaje', 'tareas', 'acuerdos', 'plan'], comer: ['viaje', 'slots', 'candidatas', 'votos', 'votos_enviados', 'acuerdos', 'lugares'], gastos: ['pagos'],
  'mas:stays': ['viaje', 'hoteles'], 'mas:transport': ['viaje', 'traslados'], 'mas:reservas': ['viaje', 'plan'], 'mas:juntos': ['acuerdos'],
  'mas:docs': ['viaje', 'hoteles', 'traslados', 'plan'], 'mas:actividad': ['hoteles', 'traslados', 'plan', 'pagos'],
};
// Cada tarjeta de la portada de Trip depende de lo suyo.
export const NUCLEO_TARJETA = { stays: ['viaje', 'hoteles'], transport: ['viaje', 'traslados'], reservas: ['viaje', 'plan'], juntos: ['acuerdos'], docs: ['viaje', 'hoteles', 'traslados', 'plan'], actividad: ['hoteles', 'traslados', 'plan', 'pagos'] };
export const nucleoDe = (tab, sub) => NUCLEO[tab === 'mas' && sub ? 'mas:' + sub : tab] || [];
export const sinCopiaDe = (necesarias, fallas, cargadas) => (necesarias || []).filter(t => (fallas || new Set()).has(t) && !(cargadas && cargadas.has(t)));

const horaTxt = (iso, loc) => { const d = new Date(iso); return Number.isNaN(+d) ? '' : d.toLocaleTimeString(loc, { hour: '2-digit', minute: '2-digit' }); };
// Texto del aviso general. horas: { tabla: ISO } de la última vez que cada tabla se leyó bien. Sin hora real no se dice ninguna.
export function textoAvisoCarga({ sin = [], con = [], horas = {}, en = false, loc = en ? 'en-US' : 'es-MX' } = {}) {
  const out = [];
  if (sin.length) out.push(en ? `Couldn't load: ${lista(partes(sin, en), en)}.` : `No se pudo cargar: ${lista(partes(sin, en), en)}.`);
  if (con.length) {
    const hs = con.map(t => horas[t]).filter(h => h && !Number.isNaN(+new Date(h))).sort();
    const h = hs.length ? horaTxt(hs[0], loc) : '';
    { const t = en ? `Couldn't update: ${lista(partes(con, en), en)}. Showing what was saved${h ? ' at ' + h : ''}` : `No se pudo actualizar: ${lista(partes(con, en), en)}. Se muestra lo guardado${h ? ' a las ' + h : ''}`; out.push(/\.$/.test(t) ? t : t + '.'); } // «p.m.» ya trae su punto
  }
  return out.join(' ');
}
// Lo que dice una pantalla (o tarjeta) cuyo dato no cargó, en lugar de su estado vacío.
export const textoNoCargo = (ts, en = false) => en ? `Couldn't load ${lista(partes(ts, en), en)}. This is not an empty list: we don't know yet.` : `No se pudo cargar ${lista(partes(ts, en), en)}. No es que esté vacío: todavía no se sabe.`;
export const textoTarjetaNoCargo = (en = false) => en ? 'Couldn\'t load' : 'No se pudo cargar';

// ---------- s_vuelta5a: qué tablas necesita cada afirmación ----------
// Principio: si una tabla no se pudo leer y no hay copia, la app no afirma nada que dependa de ella (ni «no hay», ni «falta», ni un conteo,
// ni un botón para crear lo que quizá ya existe). Aquí vive el mapa «regla de hallazgo o bloque de pantalla → tablas». Se aplica en un solo sitio:
// filtrarHallazgos() donde se generan los avisos (revisar de reglas.js más el de la mascota) y bloqueSinCarga() donde se pinta cada bloque.
// «viaje» entra en toda regla que usa ciudades o días del itinerario.
export const DEPENDE_REGLA = {
  noche_sin_hotel: ['viaje', 'hoteles'], cancelacion_hotel: ['hoteles'], hotel_sin_confirmar: ['hoteles', 'pagos'],
  traslado_falta: ['viaje', 'traslados'], traslado_sin_boleto: ['viaje', 'traslados'], traslado_limite_invalido: ['viaje', 'traslados'],
  entrada_sin_reserva: ['viaje', 'plan'],
  ancla_sin_decidir: ['viaje', 'slots', 'candidatas', 'votos', 'votos_enviados', 'acuerdos', 'lugares'], ancla_sin_reserva: ['viaje', 'slots', 'lugares'],
  cerrado: ['viaje', 'plan', 'slots', 'lugares'], antes_apertura: ['viaje', 'plan', 'lugares'], horario_desconocido: ['viaje', 'plan', 'slots', 'lugares'],
  candidata_cerrada: ['viaje', 'slots', 'candidatas', 'lugares'], doble_comida: ['viaje', 'slots', 'plan', 'lugares'],
  lau_vacio: ['viaje', 'plan', 'traslados'], reencuentro: ['viaje', 'plan'], mismo_lugar: ['viaje', 'plan', 'lugares'], traslado_corto: ['viaje', 'plan', 'lugares'],
  choque_horario: ['viaje', 'plan', 'traslados'], choque_posible: ['viaje', 'plan', 'traslados'], llega_tarde: ['viaje', 'plan', 'traslados'], colchon_vuelo: ['viaje', 'plan', 'traslados'],
  cambio_no_cabe: ['viaje', 'plan', 'hoteles', 'traslados'], sin_respiro: ['viaje', 'plan'],
  trampa: ['lugares', 'plan', 'candidatas', 'slots'], ficha_sin_fuente: ['lugares', 'plan', 'candidatas', 'slots'], ficha_vieja: ['lugares', 'plan', 'candidatas', 'slots'],
  pago_sin_clasificar: ['pagos'], tarea: ['tareas'], mascota: ['perfil', 'tareas'],
};
// Todas las tablas de las que depende algún aviso: un CONTEO de pendientes solo es cierto si ninguna falló sin copia.
export const TABLAS_DE_AVISOS = [...new Set(Object.values(DEPENDE_REGLA).flat())];
// Bloques de pantalla (no son hallazgos) que afirman algo con una tabla.
export const DEPENDE_BLOQUE = {
  'conteo:pendientes': TABLAS_DE_AVISOS,
  'dia:hotel_de_la_noche': ['viaje', 'hoteles'],
  'dia:cadena_de_cambio': ['viaje', 'hoteles', 'traslados', 'plan'],
  'dia:vacio': ['plan', 'traslados'],
  'dia:puntos_del_mapa': ['plan', 'lugares'],
  'gastos:presupuesto': ['presupuesto'],
  'gastos:costos': ['viaje', 'hoteles', 'traslados', 'plan'], 'trip:pagos': ['pagos'],
  'trip:docs': NUCLEO_TARJETA.docs, 'trip:actividad': NUCLEO_TARJETA.actividad,
  // s_vuelta7a: lo que antes se leía de tablas «secundarias» y la pantalla afirmaba como dato.
  'comer:evidencias': ['evidencias'], 'comer:posiciones': ['posiciones'], 'falta:sugerencias': ['sugerencias'],
  'cuenta:perfil': ['perfil'],
  'dia:agregar_lugar': ['lugares'], 'asistente:fecha': ['viaje'],
  'asistente:alta_plan': ['plan', 'viaje'], 'asistente:alta_tareas': ['tareas'],
};
export const faltanDeBloque = (id, fallas, cargadas) => sinCopiaDe(DEPENDE_BLOQUE[id], fallas, cargadas);
// Filtro único de hallazgos: deja los que no dependen de una tabla sin leer. Devuelve también qué tablas faltan para algún aviso.
export function filtrarHallazgos(hs, fallas, cargadas) {
  const visibles = [], omitidas = new Set();
  for (const h of hs || []) {
    const f = sinCopiaDe(DEPENDE_REGLA[h.regla] || [], fallas, cargadas);
    if (f.length) f.forEach(t => omitidas.add(t)); else visibles.push(h);
  }
  return { visibles, faltan: sinCopiaDe(TABLAS_DE_AVISOS, fallas, cargadas), omitidas: [...omitidas] };
}
// Una sola línea para decir qué avisos no se pueden dar.
export const textoAvisosSinCarga = (ts, en = false) => en ? `Couldn't load ${lista(partes(ts, en), en)}, so the warnings and counts that depend on it are not shown.` : `No se pudo cargar ${lista(partes(ts, en), en)}, así que no se muestran los avisos ni los conteos que dependen de eso.`;
