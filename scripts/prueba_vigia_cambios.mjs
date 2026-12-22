// Vigía de cambios (22-dic-2026), de punta a punta y sin red: correo de aerolínea → lector del script de Gmail (reservas_jsonld.js)
// → armado del servidor (ingest/logica.js) → base LOCAL (private.ingresar_reserva en una transacción con rollback) → bandeja (bandeja.js).
// También: la búsqueda de Gmail incluye aerolíneas y avisos de cambio, y el encargo al modelo pide la hora NUEVA. Vuelos inventados (ZZ).
// Uso: node scripts/prueba_vigia_cambios.mjs  (necesita la base local insieme_ronda_app con 2026-12-22_vigia_cambios.sql aplicada)
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { reservasDeHtml } from './reservas_jsonld.js';
import { filaDeReserva, itemReserva, numeroVuelo } from '../supabase/functions/ingest/logica.js';
import { cuerpoReservaLlm } from '../supabase/functions/ingest/llm_reservas.js';
import { bandejaHTML } from '../web/bandeja.js';

let ok = 0, mal = 0;
const t = (nombre, cond, extra = '') => { if (cond) ok++; else { mal++; console.log('✗', nombre, extra); } };
const VIAJE = { inicio: '2032-09-03', fin: '2032-09-18' };

// 1. Número de vuelo
for (const [m, n] of [['vuelo ZZ 1234', 'ZZ1234'], ['vuelo ZZ 01234', 'ZZ1234'], ['ZZ1234', 'ZZ1234'], ['vuelo LA 800', 'LA800'], ['vuelo 4O 123', '4O123'],
  ['tren Frecciarossa 9512', null], ['Italo 8923', null], ['bus 12', null], ['Uber a Roma', null], ['vuelo', null], [null, null]]) t(`número de ${m}`, numeroVuelo(m) === n, numeroVuelo(m));

// 2. Correo con JSON-LD de un vuelo movido → ítem con vuelo
const correo = `<html><body><p>Su vuelo cambió de horario.</p><script type="application/ld+json">${JSON.stringify({
  '@context': 'http://schema.org', '@type': 'FlightReservation', reservationNumber: 'ZZQ9X1', reservationStatus: 'http://schema.org/ReservationConfirmed',
  reservationFor: { '@type': 'Flight', flightNumber: '123', airline: { '@type': 'Airline', iataCode: 'ZZ' },
    departureAirport: { '@type': 'Airport', iataCode: 'AAA' }, arrivalAirport: { '@type': 'Airport', iataCode: 'BBB' },
    departureTime: '2032-09-18T15:00:00+02:00', arrivalTime: '2032-09-18T17:20:00+02:00' } })}</script></body></html>`;
const rs = reservasDeHtml(correo);
t('el lector encuentra un vuelo', rs.length === 1 && rs[0].tipo === 'traslado', JSON.stringify(rs));
const it = itemReserva(filaDeReserva(rs[0], 'osv', { mensajeId: 'gmail-prueba-1', indice: 0, viaje: VIAJE }));
t('el ítem lleva el vuelo', it.vuelo?.numero === 'ZZ123' && it.vuelo.d === 18 && it.vuelo.sale === '15:00' && it.vuelo.llega === '17:20', JSON.stringify(it.vuelo));
t('el ítem sigue por confirmar (nada se escribe solo)', it.por_confirmar === true);

// 3. Base local: el mismo vuelo ya está en el plan a las 12:45 → «cambio»
const sql = `begin;
insert into public.plan (id, d, h, quien, txt) values ('eeeeeeee-0000-0000-0000-0000000000f1', 18, '12:45', 'osv', 'Vuelo ZZ123 a Ciudad Uno');
select private.ingresar_reserva('osv', $j$${JSON.stringify(it)}$j$::jsonb)::text;
select coalesce((select tipo || '|' || (propuesta->'antes'->>'h') || '|' || (propuesta->'despues'->>'h') || '|' || (propuesta->'despues'->>'llega') from public.por_confirmar where ref_id = 'eeeeeeee-0000-0000-0000-0000000000f1' and estado = 'pendiente'), 'nada');
select private.ingresar_reserva('osv', $j$${JSON.stringify(it)}$j$::jsonb)::text;
select h from public.plan where id = 'eeeeeeee-0000-0000-0000-0000000000f1';
rollback;`;
let out = '';
try { out = execFileSync('docker', ['exec', '-i', 'supabase_db_insieme_ronda_app', 'psql', '-U', 'postgres', '-d', 'postgres', '-X', '-At', '-v', 'ON_ERROR_STOP=1'], { input: sql, encoding: 'utf8' }); }
catch (e) { console.log('✗ base local:', String(e.stderr || e.message).slice(0, 300)); mal++; }
const ls = out.trim().split('\n').filter(l => !/^(BEGIN|INSERT|ROLLBACK)/.test(l));
t('la base propone el cambio', /"motivo": "cambio_de_horario"/.test(ls[0] || ''), ls[0]);
t('antes 12:45, ahora 15:00, llega 17:20', ls[1] === 'cambio|12:45|15:00|17:20', ls[1]);
t('el mismo correo otra vez = repetido', /"duplicate"/.test(ls[2] || ''), ls[2]);
t('el plan no cambió solo', ls[3] === '12:45', ls[3]);

// 4. Bandeja: antes / ahora y los dos botones
const x = { id: 'p1', tipo: 'cambio', estado: 'pendiente', motivo: 'cambio_de_horario', ref_tabla: 'plan', ref_id: 'r1', propuesta: { vuelo: 'ZZ123', antes: { d: 18, h: '12:45' }, despues: { d: 18, h: '15:00', llega: '17:20' }, llegada: false } };
const h = bandejaHTML([x], { buscar: () => ({ id: 'r1', txt: 'Vuelo ZZ123 a Ciudad Uno' }) });
t('bandeja: dice qué vuelo cambió', /ZZ123/.test(h) && /12:45/.test(h) && /15:00/.test(h));
t('bandeja: botón para poner la hora nueva y para dejarlo', /data-accion="confirmar"/.test(h) && /data-accion="descartar"/.test(h));
t('bandeja: no muestra la clave interna', !/cambio_de_horario/.test(h));

// 5. Gmail y modelo
const gs = readFileSync(new URL('./gmail_reservas_ciclo.gs', import.meta.url), 'utf8');
const consulta = new Function(gs.replace(/function [\s\S]*/, '') + '; return CONSULTA_RESERVAS_BASE;')();
for (const k of ['airfrance.com', 'latam.com', 'skyairline.com', 'delta.com', 'aircanada.com', 'cambio', 'schedule', 'delay', 'cancelled', 'changement', 'variazione']) t(`Gmail busca ${k}`, consulta.includes(k));
t('Gmail sigue excluyendo lo ya procesado', /-label:Insieme-reservas$/.test(consulta));
t('copia de la app = script generado', readFileSync(new URL('../web/gmail_reservas.gs.txt', import.meta.url), 'utf8') === readFileSync(new URL('./gmail_reservas.gs', import.meta.url), 'utf8'));
t('el modelo toma la hora NUEVA de un aviso de cambio', /schedule change/.test(cuerpoReservaLlm('x').system) && /NEW dates and times/.test(cuerpoReservaLlm('x').system));

console.log(mal ? `${ok} bien, ${mal} fallas` : `ok ${ok}`);
process.exit(mal ? 1 : 0);
