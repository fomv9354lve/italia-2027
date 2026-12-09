// Pruebas de scripts/reservas_jsonld.js y de supabase/functions/ingest/logica.js con fixtures sintéticos.
// Uso: node scripts/prueba_reservas.mjs  → termina en «ok N»
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { extraerJsonLd, extraerMicrodata, normalizarReserva, reservasDeHtml } from './reservas_jsonld.js';
import { cuerpoReservaLlm, reservaDeRespuestaLlm, extraerReservaConLlm, ESQUEMA_RESERVA, MODELO_RESERVAS } from '../supabase/functions/ingest/llm_reservas.js';
import { filaDeReserva as filaDeReservaBase, diaDelViaje } from '../supabase/functions/ingest/logica.js';
import { VIAJE } from './fixtures/viaje_sintetico.mjs'; // viaje sintético: en producción ingest lo lee de public.viaje
const filaDeReserva = (c, rol, o = {}) => filaDeReservaBase(c, rol, { viaje: VIAJE, ...o });
const fx = n => readFileSync(new URL('./fixtures/' + n, import.meta.url), 'utf8');
let n = 0;
const pend = [], falla = (nombre, e) => { console.error('FALLA:', nombre, '\n', e.message); process.exit(1); };
const prueba = (nombre, f) => { try { const r = f(); if (r && r.then) pend.push(r.then(() => { n++; }, e => falla(nombre, e))); else n++; } catch (e) { falla(nombre, e); } };

prueba('hotel: nombre, ciudad, fechas, precio con coma decimal', () => {
  const [h, ...resto] = reservasDeHtml(fx('reserva_hotel.html'));
  assert.equal(resto.length, 0);
  assert.equal(h.tipo, 'hotel'); assert.equal(h.nombre, 'Hotel Ejemplo Roma'); assert.equal(h.ciudad, 'Roma');
  assert.equal(h.fecha_inicio, '2029-09-03'); assert.equal(h.fecha_fin, '2029-09-06');
  assert.equal(h.hora, '15:00'); assert.equal(h.hora_llegada, '11:00');
  assert.equal(h.costo, 1234.5); assert.equal(h.moneda, 'EUR'); assert.equal(h.confirmacion, 'SINT-0001');
  assert.match(h.direccion, /Via Falsa 1/);
});
prueba('arreglo, @graph, bloque roto y objeto ajeno', () => {
  assert.equal(extraerJsonLd(fx('reserva_varias.html')).length, 7); // 2 del arreglo + contenedor y 3 del @graph + 1 cancelada; el bloque roto no cuenta
});
prueba('tren: origen, destino, horas y medio', () => {
  const t = reservasDeHtml(fx('reserva_varias.html')).find(r => r.confirmacion === 'SINT-T1');
  assert.deepEqual([t.tipo, t.origen, t.destino, t.hora, t.hora_llegada, t.fecha_inicio], ['traslado', 'Roma Termini', 'Firenze S.M.N.', '09:10', '10:45', '2029-09-08']);
  assert.equal(t.medio, 'Trenitalia 9999');
});
prueba('vuelo: la hora es la escrita, sin cambiar de zona', () => {
  const v = reservasDeHtml(fx('reserva_varias.html')).find(r => r.confirmacion === 'SINT-F1');
  assert.deepEqual([v.origen, v.destino, v.hora, v.hora_llegada, v.fecha_inicio, v.fecha_fin], ['YYZ', 'FCO', '18:30', '08:15', '2029-09-02', '2029-09-03']);
  assert.equal(v.medio, 'vuelo XX 123');
});
prueba('entrada y restaurante', () => {
  const rs = reservasDeHtml(fx('reserva_varias.html'));
  const e = rs.find(r => r.tipo === 'entrada'), c = rs.find(r => r.tipo === 'restaurante');
  assert.deepEqual([e.nombre, e.hora, e.personas, e.ciudad], ['Museo Inventado', '10:30', 2, 'Roma']);
  assert.deepEqual([c.nombre, c.hora, c.personas, c.direccion, c.fecha_inicio], ['Trattoria Inventada', '20:30', 2, 'Via Ficticia 3, Roma', '2029-09-05']);
});
prueba('cancelada se marca aparte y no es hotel', () => {
  const c = reservasDeHtml(fx('reserva_varias.html')).find(r => r.confirmacion === 'SINT-C');
  assert.equal(c.tipo, 'cancelada');
});
prueba('sin JSON-LD o con basura: lista vacía, sin lanzar', () => {
  assert.deepEqual(reservasDeHtml('<p>hola</p>'), []); assert.deepEqual(reservasDeHtml(null), []);
  assert.equal(normalizarReserva({ '@type': 'Person' }), null);
});
prueba('sin duplicados si el mismo bloque aparece dos veces', () => {
  const h = fx('reserva_hotel.html'); assert.equal(reservasDeHtml(h + h).length, 1);
});
prueba('JSON-LD escapado en HTML (&quot;) se lee', () => {
  const s = '<script type="application/ld+json">{&quot;@type&quot;:&quot;FoodEstablishmentReservation&quot;,&quot;startTime&quot;:&quot;2029-09-09T13:00:00&quot;,&quot;reservationFor&quot;:{&quot;name&quot;:&quot;X&quot;}}</script>';
  assert.equal(reservasDeHtml(s)[0].hora, '13:00');
});
prueba('diaDelViaje: solo da el día si la fecha cae entre inicio y fin del viaje', () => {
  assert.equal(diaDelViaje('2029-09-08', VIAJE), 8); assert.equal(diaDelViaje('2029-10-01', VIAJE), null); assert.equal(diaDelViaje(null, VIAJE), null);
  assert.equal(diaDelViaje('2029-09-02', VIAJE), null); assert.equal(diaDelViaje('2029-09-03', VIAJE), 3); assert.equal(diaDelViaje('2029-09-18', VIAJE), 18);
  assert.equal(diaDelViaje('2029-09-19', VIAJE), null); assert.equal(diaDelViaje('2029-09-19', VIAJE, 1), 19); assert.equal(diaDelViaje('2029-09-20', VIAJE, 1), null);
  assert.equal(diaDelViaje('2029-09-08', null), null); assert.equal(diaDelViaje('2029-09-08', { inicio: 'x', fin: 'y' }), null); assert.equal(diaDelViaje('2031-09-08', VIAJE), null, 'otro año');
  assert.equal(filaDeReservaBase({ tipo: 'hotel', nombre: 'H', fecha_inicio: '2029-09-05', fecha_fin: '2029-09-07' }, 'osv').motivo, 'viaje_no_cargado', 'sin fila de viaje: por confirmar, no descartada');
});
prueba('filaDeReserva: hotel → tabla hoteles', () => {
  const f = filaDeReserva(reservasDeHtml(fx('reserva_hotel.html'))[0], 'osv');
  assert.equal(f.tabla, 'hoteles'); assert.deepEqual([f.fila.desde, f.fila.hasta, f.fila.costo_eur, f.fila.origen, f.fila.editado_por], [3, 6, 1234.5, 'correo', 'osv']);
  assert.equal(f.clave.confirmacion, 'SINT-0001');
});
prueba('filaDeReserva: tren → traslados; restaurante → plan; fuera de mayo → motivo', () => {
  const rs = reservasDeHtml(fx('reserva_varias.html'));
  const t = filaDeReserva(rs.find(r => r.confirmacion === 'SINT-T1'), 'lau');
  assert.deepEqual([t.tabla, t.fila.d, t.fila.de, t.fila.sale, t.fila.boleto], ['traslados', 8, 'Roma Termini', '09:10', 'SINT-T1']);
  const p = filaDeReserva(rs.find(r => r.tipo === 'restaurante'), 'lau');
  assert.deepEqual([p.tabla, p.fila.d, p.fila.h, p.fila.quien, p.fila.reservado], ['plan', 5, '20:30', 'ambos', true]);
  const v = filaDeReserva({ ...rs.find(r => r.confirmacion === 'SINT-F1'), fecha_inicio: '2029-08-30' }, 'osv');
  assert.equal(v.tabla, undefined); assert.equal(v.motivo, 'outside_trip_dates');
  const c = filaDeReserva({ tipo: 'cancelada' }, 'osv'); assert.deepEqual([c.motivo, c.por_confirmar], ['cancelacion_recibida', true], '[ronda 5] una cancelación no borra nada sola: va a «por confirmar»');
});
prueba('Microdata: hotel con reservationId, direccion anidada, meta/time/link y script ignorado', () => {
  const rs = reservasDeHtml(fx('reserva_microdata.html'));
  assert.equal(extraerMicrodata(fx('reserva_microdata.html')).length, 1);
  assert.equal(rs.length, 1); const h = rs[0];
  assert.deepEqual([h.tipo, h.nombre, h.ciudad, h.confirmacion, h.estado], ['hotel', 'Albergo Microdato', 'Firenze', 'SINT-M1', 'Confirmed']);
  assert.deepEqual([h.fecha_inicio, h.fecha_fin, h.hora, h.hora_llegada, h.costo, h.moneda], ['2029-09-08', '2029-09-10', '14:00', '10:30', 480, 'EUR']);
  assert.match(h.direccion, /Via Inventata 7, Firenze/);
});
prueba('reservationId (JSON-LD) se acepta como confirmacion', () => {
  const s = '<script type="application/ld+json">{"@type":"LodgingReservation","reservationId":"SINT-ID","reservationFor":{"name":"H"},"checkinTime":"2029-09-03"}</script>';
  assert.equal(reservasDeHtml(s)[0].confirmacion, 'SINT-ID');
});
prueba('tren con 2 pasajeros (mismo codigo): 2 filas, boleto y asiento distintos', () => {
  const t = reservasDeHtml(fx('reserva_tren_pasajeros.html')).filter(r => r.confirmacion === 'SINT-P1');
  assert.equal(t.length, 2);
  assert.deepEqual(t.map(r => r.boleto), ['SINT-P1/T-001', 'SINT-P1/T-002']); assert.deepEqual(t.map(r => r.asiento), ['11A', '11B']);
  assert.notEqual(t[0].pasajero_id, t[1].pasajero_id);
  assert.ok(!JSON.stringify(t).includes('Sintetico'), 'el nombre del pasajero no sale en la fila');
});
prueba('tren con arreglo de boletos: una fila por boleto; en ingest no chocan entre si', () => {
  const t = reservasDeHtml(fx('reserva_tren_pasajeros.html')).filter(r => r.confirmacion === 'SINT-P2');
  assert.deepEqual(t.map(r => r.boleto), ['SINT-P2/U-1', 'SINT-P2/U-2', 'SINT-P2/U-3']);
  const f = t.map((r, i) => filaDeReserva(r, 'osv', { mensajeId: 'gmail-9', indice: i }));
  assert.equal(new Set(f.map(x => x.fila.ingesta_clave)).size, 3); assert.equal(new Set(f.map(x => x.clave.boleto)).size, 3);
  assert.equal(f[0].fila.boleto, 'SINT-P2/U-1');
  const sin = filaDeReserva(t[0], 'osv'), sin2 = filaDeReserva(t[1], 'osv');
  assert.notEqual(sin.fila.ingesta_clave, sin2.fila.ingesta_clave, 'sin id de mensaje tampoco se confunden');
});
prueba('zona horaria: Z y +00:00 pasan a hora de Roma (verano e invierno); con offset se respeta lo escrito', () => {
  const t = reservasDeHtml(fx('reserva_tren_pasajeros.html')).find(r => r.confirmacion === 'SINT-P2');
  assert.deepEqual([t.fecha_inicio, t.hora, t.hora_llegada], ['2029-09-16', '08:30', '11:55']); // CEST = UTC+2
  const z = h => reservasDeHtml('<script type="application/ld+json">{"@type":"TrainReservation","reservationNumber":"Z","reservationFor":{"departureStation":{"name":"A"},"arrivalStation":{"name":"B"},"departureTime":"' + h + '"}}</script>')[0];
  assert.deepEqual([z('2029-09-08T23:30:00Z').fecha_inicio, z('2029-09-08T23:30:00Z').hora], ['2029-09-09', '01:30']); // cruza medianoche
  assert.equal(z('2027-02-10T10:00:00+00:00').hora, '11:00'); // CET = UTC+1
  assert.equal(z('2027-03-28T00:30:00Z').hora, '01:30'); assert.equal(z('2027-03-28T01:30:00Z').hora, '03:30'); // cambio de hora, ultimo domingo de marzo
  assert.equal(z('2029-09-08T09:10:00.000+02:00').hora, '09:10'); assert.equal(z('2029-09-08T09:10:00-0400').hora, '09:10');
});
// ---- Respaldo con modelo (sin red: la llamada se inyecta) ----
const respuesta = (obj, extra = {}) => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(obj) }], ...extra });
const base = { tipo: 'hotel', nombre: 'Hotel Inventado', ciudad: 'Siena', direccion: '', fecha_inicio: '2029-09-11', fecha_fin: '2029-09-13', hora: '15:00', hora_llegada: '11:00', origen: '', destino: '', medio: '', confirmacion: 'SINT-L1', costo: '320.50', moneda: 'eur', personas: '2' };
const TEXTO = 'Gracias por reservar en Hotel Inventado, Siena. Entrada 11 de septiembre, salida 13 de septiembre. Codigo SINT-L1. Total 320.50 EUR.';
prueba('LLM: cuerpo usa Haiku 5.5, output_config.format json_schema y esquema plano permitido', () => {
  const c = cuerpoReservaLlm(TEXTO);
  assert.equal(c.model, 'claude-haiku-5-5'); assert.equal(MODELO_RESERVAS, 'claude-haiku-5-5');
  assert.equal(c.output_config.format.type, 'json_schema'); assert.equal(c.output_config.format.schema, ESQUEMA_RESERVA);
  assert.equal(c.output_format, undefined, 'output_format esta obsoleto');
  assert.equal(ESQUEMA_RESERVA.additionalProperties, false);
  const props = Object.keys(ESQUEMA_RESERVA.properties);
  assert.deepEqual([...ESQUEMA_RESERVA.required].sort(), [...props].sort(), 'todo requerido: 0 opcionales (limite 24)');
  assert.ok(props.length <= 24);
  const crudo = JSON.stringify(ESQUEMA_RESERVA);
  for (const prohibido of ['anyOf', 'oneOf', '"null"', 'minLength', 'maxLength', 'minimum', 'pattern', '$ref']) assert.ok(!crudo.includes(prohibido), prohibido);
  assert.match(c.messages[0].content, /^<email>/); assert.ok(c.messages[0].content.length < 15100);
});
prueba('LLM: respuesta valida → reserva normalizada con fuente llm; filaDeReserva la deja POR CONFIRMAR (nunca directa a la tabla)', async () => {
  const r = await extraerReservaConLlm(TEXTO, async cuerpo => { assert.ok(cuerpo.messages[0].content.includes('SINT-L1')); return respuesta(base); });
  assert.equal(r.reservas.length, 1); const h = r.reservas[0];
  assert.deepEqual([h.tipo, h.fuente, h.nombre, h.direccion, h.costo, h.moneda, h.personas, h.fecha_fin, h.hora], ['hotel', 'llm', 'Hotel Inventado', null, 320.5, 'EUR', 2, '2029-09-13', '15:00']);
  const f = filaDeReserva(h, 'osv', { mensajeId: 'gmail-7', indice: 0 });
  assert.deepEqual([f.tabla, f.fila.desde, f.fila.hasta, f.fila.origen, f.fila.confirmacion, f.por_confirmar], ['hoteles', 11, 13, 'correo_llm', 'SINT-L1', 'extraida_por_modelo']);
});
prueba('LLM: negativas y basura no dan reserva (refusal, max_tokens, JSON roto, tipo ninguna, fecha mala)', async () => {
  const caso = async resp => (await extraerReservaConLlm(TEXTO, async () => resp));
  assert.equal((await caso(respuesta(base, { stop_reason: 'refusal' }))).motivo, 'llm_refusal');
  assert.equal((await caso(respuesta(base, { stop_reason: 'max_tokens' }))).motivo, 'llm_max_tokens');
  assert.equal((await caso({ stop_reason: 'end_turn', content: [{ type: 'text', text: '{rota' }] })).motivo, 'llm_bad_json');
  assert.equal((await caso(respuesta({ ...base, tipo: 'ninguna' }))).motivo, 'llm_not_a_booking');
  assert.equal((await caso(respuesta({ ...base, tipo: 'vuelo' }))).motivo, 'llm_bad_type');
  assert.equal((await caso(respuesta({ ...base, fecha_inicio: '11/09/2029' }))).motivo, 'llm_no_date');
  assert.equal((await caso(respuesta({ ...base, fecha_inicio: '2027-13-45' }))).motivo, 'llm_no_date');
  assert.equal((await caso(null)).motivo, 'llm_empty');
});
prueba('LLM: si la llamada falla es transitorio; texto corto no llama; hora y costo invalidos quedan null', async () => {
  let llamadas = 0;
  assert.equal((await extraerReservaConLlm(TEXTO, async () => { llamadas++; throw new Error('red'); })).motivo, 'llm_unavailable');
  assert.equal((await extraerReservaConLlm('hola', async () => { llamadas++; return respuesta(base); })).motivo, 'no_text'); assert.equal(llamadas, 1);
  const r = (await extraerReservaConLlm(TEXTO, async () => respuesta({ ...base, hora: '25:99', costo: 'caro', moneda: 'EUR', personas: 'dos' }))).reservas[0];
  assert.deepEqual([r.hora, r.costo, r.moneda, r.personas], [null, null, null, null]);
});
prueba('LLM: ingest/index.ts lo usa solo sin reservas; la llave la lee _shared/modelo.js de Deno.env y no se escribe', () => {
  const idx = readFileSync(new URL('../supabase/functions/ingest/index.ts', import.meta.url), 'utf8');
  assert.match(idx, /!lista\.length && typeof b\.texto === 'string'/); assert.match(idx, /crearModelo\(\{ env: k => Deno\.env\.get\(k\)/); assert.doesNotMatch(idx, /ANTHROPIC_API_KEY'\)/);
  assert.ok(!/sk-ant-/.test(idx + readFileSync(new URL('../supabase/functions/ingest/llm_reservas.js', import.meta.url), 'utf8')));
});
// ---- Apps Script: ciclo reservasNuevas con Gmail, UrlFetch y Properties de mentira ----
const gs = readFileSync(new URL('./gmail_reservas.gs', import.meta.url), 'utf8');
function entorno({ mensajes, respuestas, props = {} }) {
  const enviados = [], etiquetas = [], almacen = { RESERVAS: 'https://x.test/ingest/reserva', SECRETO_RESERVAS: 'secreto-de-pruebas-0123456789', ...props };
  const msg = (id, html, plano = 'Cuerpo de texto de una confirmacion sintetica sin marcado alguno, suficientemente largo.') => ({ getId: () => id, getBody: () => html, getPlainBody: () => plano, getSubject: () => 'Confirmacion', isInTrash: () => false });
  const hilos = mensajes.map(ms => { const propias = []; return { getMessages: () => ms.map(([id, html]) => msg(id, html)), addLabel: l => { etiquetas.push(l); propias.push(l); }, getLabels: () => propias.map(x => ({ getName: () => x })) }; });
  const ctx = vm.createContext({ console, JSON, Date, Error,
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => almacen[k] ?? null, setProperty: (k, v) => { almacen[k] = v; } }) },
    GmailApp: { search: (q, a, b) => { ctx.__consulta = q; return hilos; }, getUserLabelByName: () => null, createLabel: n => n },
    UrlFetchApp: { fetch: (u, o) => { enviados.push({ u, cuerpo: JSON.parse(o.payload) }); const r = respuestas.shift() ?? { guardado: true }; if (r instanceof Error) throw r; return { getContentText: () => JSON.stringify(r) }; } } });
  vm.runInContext(gs, ctx);
  return { ctx, enviados, etiquetas, almacen };
}
prueba('gmail_reservas.gs esta al dia con sus dos fuentes (regenerarlo no cambia nada)', () => {
  const antes = readFileSync(new URL('./gmail_reservas.gs', import.meta.url), 'utf8');
  execFileSync('nice', ['-n', '15', 'sh', fileURLToPath(new URL('./sincronizar_gmail_reservas.sh', import.meta.url))], { stdio: 'pipe' });
  assert.equal(readFileSync(new URL('./gmail_reservas.gs', import.meta.url), 'utf8'), antes);
  assert.ok(!/^export /m.test(antes));
});
prueba('ciclo: con JSON-LD manda {id, reservas}; sin marcado manda {id, texto}; etiqueta el hilo al terminar', () => {
  const e = entorno({ mensajes: [[['a1', fx('reserva_hotel.html')]], [['b2', '<p>sin marcado</p>']]], respuestas: [{ guardado: true }, { guardado: true }] });
  e.ctx.reservasNuevas();
  assert.equal(e.enviados.length, 2);
  assert.equal(e.enviados[0].cuerpo.id, 'gmail-a1'); assert.equal(e.enviados[0].cuerpo.reservas[0].confirmacion, 'SINT-0001'); assert.equal(e.enviados[0].cuerpo.texto, undefined);
  assert.equal(e.enviados[1].cuerpo.id, 'gmail-b2'); assert.match(e.enviados[1].cuerpo.texto, /^Subject: Confirmacion/); assert.equal(e.enviados[1].cuerpo.reservas, undefined);
  assert.deepEqual(e.etiquetas, ['Insieme-reservas', 'Insieme-reservas']); assert.match(e.ctx.__consulta, /-label:Insieme-reservas$/);
});
prueba('ciclo idempotente: un segundo ciclo no vuelve a mandar lo ya confirmado; el error del servidor se reintenta', () => {
  const e = entorno({ mensajes: [[['a1', fx('reserva_hotel.html')], ['a2', fx('reserva_hotel.html')]]], respuestas: [{ guardado: true }, { error: 'x' }, { guardado: true }] });
  e.ctx.reservasNuevas();
  assert.equal(e.enviados.length, 2); assert.equal(e.etiquetas.length, 0, 'a2 fallo: el hilo no se marca');
  const est = JSON.parse(e.almacen.RESERVAS_ESTADO); assert.deepEqual([est['gmail-a1'].e, est['gmail-a2'].e, est['gmail-a2'].n], ['listo', 'pendiente', 1]);
  e.ctx.reservasNuevas();
  assert.deepEqual(e.enviados.slice(2).map(x => x.cuerpo.id), ['gmail-a2']); assert.equal(e.etiquetas.length, 1);
  e.ctx.reservasNuevas(); assert.equal(e.enviados.length, 3, 'tercer ciclo: nada que mandar');
});
prueba('ciclo [ronda 5]: descartado:true NO es listo (va a «Insieme-revisar», visible); a los 5 fallos de red, igual; sin RESERVAS lanza', () => {
  const d = entorno({ mensajes: [[['d1', '<p>x</p>']]], respuestas: [{ descartado: true, error: 'no reservations' }] }); d.ctx.reservasNuevas(); assert.deepEqual(d.etiquetas, ['Insieme-revisar']);
  const f = entorno({ mensajes: [[['f1', '<p>x</p>']]], respuestas: Array(5).fill(new Error('red')) });
  for (let i = 0; i < 4; i++) { f.ctx.reservasNuevas(); assert.equal(f.etiquetas.length, 0); }
  f.ctx.reservasNuevas(); assert.deepEqual(f.etiquetas, ['Insieme-revisar']); assert.equal(f.enviados.length, 5);
  f.ctx.reservasNuevas(); assert.equal(f.enviados.length, 5, 'un mensaje en «revisar» no se vuelve a mandar');
  assert.throws(() => entorno({ mensajes: [], respuestas: [], props: { RESERVAS: '' } }).ctx.reservasNuevas(), /RESERVAS or SECRETO_RESERVAS is missing/);
});
// ---- Ronda 2 parte A (Codex): M5 ----
import { MAX_LOTE_RESERVAS, resumenLote } from '../supabase/functions/ingest/logica.js';
prueba('M5: el 30 de mayo no es día del viaje (3 al 18); el 2 y el 19 tampoco, salvo la salida del hotel', () => {
  const h = (a, b) => ({ tipo: 'hotel', nombre: 'H', fecha_inicio: a, fecha_fin: b });
  assert.equal(filaDeReserva(h('2029-09-30', '2029-09-31'), 'osv').motivo, 'outside_trip_dates');
  assert.equal(filaDeReserva(h('2029-09-02', '2029-09-04'), 'osv').motivo, 'outside_trip_dates');
  assert.equal(filaDeReserva(h('2029-09-18', '2029-09-19'), 'osv').fila.hasta, 19);
  assert.equal(filaDeReserva({ tipo: 'traslado', origen: 'A', destino: 'B', fecha_inicio: '2029-09-30' }, 'osv').motivo, 'outside_trip_dates');
});
prueba('M5: un hotel sin fecha de salida no inventa noches', () => {
  assert.equal(filaDeReserva({ tipo: 'hotel', nombre: 'H', fecha_inicio: '2029-09-05' }, 'osv').motivo, 'missing_dates');
  assert.equal(filaDeReserva({ tipo: 'hotel', nombre: 'H', fecha_inicio: '2029-09-05', fecha_fin: '2029-09-05' }, 'osv').motivo, 'missing_dates');
});
prueba('M5: conteos del lote (con «por confirmar») y rechazo del lote excesivo (21)', () => {
  assert.equal(MAX_LOTE_RESERVAS, 20);
  assert.deepEqual(resumenLote([{ guardada: true }, { guardada: false, motivo: 'duplicate' }, { guardada: false, motivo: 'outside_trip_dates' }, { guardada: false, por_confirmar: true, motivo: 'missing_name' }]), { guardadas: 1, repetidas: 1, por_confirmar: 1, descartadas: 1 });
  const idx = readFileSync(new URL('../supabase/functions/ingest/index.ts', import.meta.url), 'utf8');
  assert.match(idx, /b\.reservas\.length > MAX_LOTE_RESERVAS\) return json\(\{ error: 'too_many_reservations'/); assert.doesNotMatch(idx, /reservas\.slice\(0, 20\)/);
  assert.match(readFileSync(new URL('../supabase/migraciones/2026-12-09_funciones_codex.sql', import.meta.url), 'utf8'), /exception when unique_violation then/); // [cierre A1] el 23505 se decide en la base
});

await Promise.all(pend);
console.log('ok ' + n);
