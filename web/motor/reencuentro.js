// «Reencuentro»: el aviso «llego X min tarde» (hora de Italia + pin), la distancia y dirección al punto de
// encuentro con solo el GPS, y el estado honesto del aviso. Lógica pura, sin DOM ni red: reencuentro_ui.js la pinta.
// Límite: «a pie» es una estimación en línea recta con factor de calle, no una ruta.
import { distM } from './tiempos.js';
import { posicionValida, sumarMinutosRoma, mesDelViaje } from './sigue.js';
import { PAQUETE } from '../paquete.js';

const HORA = /^([01]\d|2[0-3]):([0-5]\d)$/;
const A_PIE_KMH = 4.5, FACTOR_CALLE = 1.3;
const CARD_ES = ['norte', 'noreste', 'este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste'];
const CARD_EN = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
const MAX_MIN = 720;

const coordOk = l => !!l && typeof l.lat === 'number' && typeof l.lng === 'number' && Number.isFinite(l.lat) && Number.isFinite(l.lng) && Math.abs(l.lat) <= 90 && Math.abs(l.lng) <= 180;
const limpio = s => String(s ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80); // \s cubre también U+2028/2029

/** Liga de Google Maps con pin (https), solo con coordenadas numéricas en rango; si no, null. */
export function ligaPin(lugar) {
  if (!coordOk(lugar)) return null;
  const u = new URL('https://www.google.com/maps/search/');
  u.searchParams.set('api', '1'); u.searchParams.set('query', `${lugar.lat},${lugar.lng}`);
  return u.href.replace('%2C', ',');
}

/** Suma minutos a {d, h:'HH:MM'} en hora de Italia (con horario de verano, vía Intl); pasa de día a medianoche. Inválido, sin viaje configurado o fuera del viaje → null. */
export function sumarMinutos(enc, minutos) {
  if (!Number.isInteger(minutos) || minutos < 0 || minutos > MAX_MIN) return null;
  return sumarMinutosRoma(enc, minutos);
}

// «5 de mayo» / «May 5» con el mes del viaje configurado (nada de fechas fijas en el código).
export function diaConMes(d, es) {
  const v = mesDelViaje(); if (!v) return es ? `día ${d}` : `day ${d}`;
  const mes = new Intl.DateTimeFormat(es ? 'es' : 'en', { timeZone: 'UTC', month: 'long' }).format(new Date(Date.UTC(v.anio, v.mes - 1, 1)));
  return es ? `${d} de ${mes}` : `${mes[0].toUpperCase()}${mes.slice(1)} ${d}`;
}

/**
 * Mensaje «llego X min tarde». `encuentro` = { d, h:'HH:MM' (hora de Italia), lugar:{ nombre, lat, lng } }.
 * Devuelve { texto, hora_nueva:{ d, h } } o null si los minutos o la hora no son válidos.
 */
export function mensajeTarde({ minutos, encuentro, idioma = 'es' } = {}) {
  const nueva = sumarMinutos(encuentro, minutos);
  if (!nueva || minutos < 1) return null;
  const es = idioma !== 'en', nombre = limpio(encuentro.lugar?.nombre), pin = ligaPin(encuentro.lugar);
  const otroDia = nueva.d !== encuentro.d;
  const cuando = es ? `${otroDia ? `el ${diaConMes(nueva.d, true)} ` : ''}a las ${nueva.h} (${PAQUETE.txt.hora_de[1]})` : `${otroDia ? `on ${diaConMes(nueva.d, false)} ` : ''}at ${nueva.h} (${PAQUETE.txt.hora_de[0]})`;
  const donde = nombre ? (es ? ` en ${nombre}` : ` at ${nombre}`) : '';
  const partes = [es ? `Llego ${minutos} min tarde.` : `I'm ${minutos} min late.`, `${es ? 'Nos vemos' : 'See you'} ${cuando}${donde}.`];
  if (pin) partes.push(`Pin: ${pin}`);
  return { texto: partes.join(' '), hora_nueva: nueva };
}

const cardinal = g => Math.round(g / 45) % 8;

/**
 * Distancia y dirección en línea recta de la posición al destino. pos pasa por posicionValida (con hora,
 * reciente, en rango); si no, null. minutos_a_pie_aprox es aproximado (4.5 km/h × 1.3 de calle), no una ruta.
 */
export function rumbo(pos, destino, { ahora = new Date() } = {}) {
  const p = posicionValida(pos, { ubicacion: true, ahora });
  if (!p || !coordOk(destino)) return null;
  const m = distM(p, destino), rad = Math.PI / 180;
  const f1 = p.lat * rad, f2 = destino.lat * rad, dl = (destino.lng - p.lng) * rad;
  const y = Math.sin(dl) * Math.cos(f2), x = Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl);
  const grados = m < 1 ? 0 : Math.round(((Math.atan2(y, x) / rad) + 360) % 360) % 360, c = cardinal(grados);
  return { m: Math.round(m), grados, cardinal_es: CARD_ES[c], cardinal_en: CARD_EN[c], minutos_a_pie_aprox: Math.max(1, Math.round(m * FACTOR_CALLE / (A_PIE_KMH * 1000 / 60))) };
}

/** Giro de la flecha en pantalla (grados) dado el rumbo al destino y el rumbo del teléfono; sin brújula → null. */
export function giroFlecha(grados, brujula) {
  if (!Number.isFinite(grados) || !Number.isFinite(brujula)) return null;
  return ((grados - brujula) % 360 + 360) % 360;
}

/**
 * Qué se puede afirmar del aviso. Nunca «visto» ni «avisado»: compartir por WhatsApp no confirma lectura.
 *  'guardado_aqui' = solo en este teléfono, en cola (hay escritor que lo recibió) · 'enviado' = el servidor lo confirmó
 *  · 'compartido' = se abrió el menú o WhatsApp con el texto (no sabemos si lo mandaste ni si lo leyó)
 *  · 'sin_guardar' = nada lo guardó ni lo compartió (sin escritor, o el escritor lo rechazó). Nunca se dice «Guardado» sin escritor.
 */
export function estadoAviso({ enCola = false, confirmadoServidor = false, compartido = false } = {}) {
  if (enCola) return 'guardado_aqui';
  if (confirmadoServidor) return 'enviado';
  if (compartido) return 'compartido';
  return 'sin_guardar';
}
