// Bloque «Reencuentro»: hora de Italia grande, lugar, botones +5/+10/+15 que producen el aviso y lo comparten,
// estado honesto, y «Sin datos: cómo llegar» (distancia y dirección con el GPS; flecha si hay brújula).
// Es una sección del hilo (no un modal). Todo dato se escapa; ligas solo https. app.js lo conecta:
// montarReencuentro(contenedor, { encuentro, pos, alCambiarHora }). Lógica en motor/reencuentro.js.
import { tr } from './reglas.js';
import { irA, webSegura } from './sigue_ui.js';
import { horaRoma, esDiaDelViaje } from './motor/sigue.js';
import { mensajeTarde, rumbo, giroFlecha, estadoAviso, diaConMes } from './motor/reencuentro.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
export const MINUTOS = Object.freeze([5, 10, 15]);
const metros = m => m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`;
const FLECHA = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 2 5 20l7-4 7 4z"/></svg>';

const ESTADO_TXT = () => ({
  guardado_aqui: tr('Saved on this phone. Pending to send.', 'Guardado en este teléfono. Pendiente de enviar.'),
  enviado: tr('Sent to the shared plan.', 'Enviado al plan compartido.'),
  sin_guardar: tr('Not saved or sent. Copy the message or try again.', 'Sin guardar ni enviar. Copia el mensaje o vuelve a intentar.'),
  rechazado: tr('Could not save the change. The meet-up time stays as it was.', 'No se pudo guardar el cambio. La hora del reencuentro queda como estaba.'),
  compartido: tr('Message opened to send. We cannot know if it was sent or read.', 'Mensaje abierto para enviar. No podemos saber si se mandó ni si lo leyeron.'),
});

/**
 * HTML del bloque. `encuentro` = { d, h, lugar:{ nombre, lat, lng } }; `estado` = estadoAviso(...) o null;
 * `rumbo` = rumbo(...) o null; `brujula` = { disponible, activa } para el botón y la flecha; `ahora` = Date.
 * Sin hora válida devuelve ''.
 */
export function reencuentroHTML({ encuentro, estado = null, rumbo: rb = null, brujula = {}, ahora = new Date() } = {}) {
  if (!encuentro || !HORA.test(encuentro.h)) return '';
  const lg = encuentro.lugar || {};
  const nom = lg.nombre ? String(lg.nombre) : tr('Meeting point', 'Punto de encuentro');
  const ir = irA(lg.lat, lg.lng);
  const dia = esDiaDelViaje(encuentro.d) ? ` · ${diaConMes(encuentro.d, tr('en', 'es') === 'es')}` : '';
  const botones = MINUTOS.map(m => `<button type="button" data-re="tarde" data-min="${m}" aria-label="${esc(tr(`I'm ${m} min late: update and share`, `Llego ${m} min tarde: cambiar y compartir`))}">+${m}</button>`).join('');
  let sd;
  if (rb) {
    const cardinal = tr(rb.cardinal_en, rb.cardinal_es);
    const flecha = brujula.activa && Number.isFinite(brujula.giro) ? `<span class="re-flecha" data-re="flecha" role="img" aria-label="${esc(tr(`Arrow to ${nom}`, `Flecha hacia ${nom}`))}" style="transform:rotate(${esc(brujula.giro)}deg)">${FLECHA}</span>` : '';
    const boton = brujula.disponible && !brujula.activa ? `<button type="button" data-re="brujula">${tr('Use compass', 'Usar brújula')}</button>` : '';
    sd = `<b>${esc(metros(rb.m))} · ${esc(cardinal)}</b>${flecha}<span class="re-nota">${esc(tr(`About ${rb.minutos_a_pie_aprox} min on foot (approximate, straight line, not a route).`, `Unos ${rb.minutos_a_pie_aprox} min a pie (aproximado, en línea recta, no es una ruta).`))}</span>${boton}`;
  } else {
    sd = `<span class="re-nota">${tr('No recent location. Turn on location to see distance and direction.', 'Sin ubicación reciente. Activa la ubicación para ver distancia y dirección.')}</span>`;
  }
  return `<section class="reencuentro" aria-labelledby="re-titulo">
<h2 id="re-titulo">${tr('Meet-up', 'Reencuentro')}</h2>
<div class="re-hora"><b>${esc(encuentro.h)}</b><span>${tr('Italy time', 'Hora de Italia')}${esc(dia)} · ${tr('now', 'ahora')} ${esc(horaRoma(ahora))}</span></div>
<div class="re-lugar"><small>${tr('Meeting point', 'Punto de encuentro')}</small><b>${esc(nom)}</b>${ir ? ` <a href="${esc(ir)}" target="_blank" rel="noopener" aria-label="${esc(tr(`Walking directions to ${nom}`, `Cómo llegar a pie a ${nom}`))}">${tr('Walking directions', 'Cómo llegar a pie')}</a>` : ''}</div>
<div class="re-botones" role="group" aria-label="${tr('Running late', 'Voy tarde')}">${botones}</div>
${estado && ESTADO_TXT()[estado] ? `<p class="re-estado" role="status">${esc(ESTADO_TXT()[estado])}</p>` : '<p class="re-estado" role="status" hidden></p>'}
<div class="re-sd"><small>${tr('No data: how to get there', 'Sin datos: cómo llegar')}</small>${sd}</div>
</section>`;
}

/**
 * Comparte el texto: navigator.share, si no una liga https://wa.me/?text=…, si no el portapapeles.
 * Devuelve 'share' | 'whatsapp' | 'copia' | null (null = no se pudo ni copiar; el usuario cancelando también es null).
 * Debe llamarse dentro del toque (iOS exige gesto del usuario para compartir y abrir ligas).
 */
export async function compartirAviso(texto, env = globalThis) {
  const t = String(texto ?? ''); if (!t) return null;
  const nav = env.navigator;
  if (nav && typeof nav.share === 'function') { try { await nav.share({ text: t }); return 'share'; } catch (e) { if (e && e.name === 'AbortError') return null; } }
  const wa = webSegura(`https://wa.me/?text=${encodeURIComponent(t)}`);
  if (wa && typeof env.open === 'function') { try { if (env.open(wa, '_blank', 'noopener')) return 'whatsapp'; } catch { } } // open devuelve null si el navegador bloqueó la ventana: no se afirma que abrió
  if (nav?.clipboard && typeof nav.clipboard.writeText === 'function') { try { await nav.clipboard.writeText(t); return 'copia'; } catch { } }
  return null;
}

/**
 * Monta el bloque en `contenedor`. opciones:
 *  encuentro  { d, h, lugar }  · pos  posición {lat,lng,t} o función que la devuelve · ahora  () => Date (pruebas)
 *  alCambiarHora({ d, h, minutos, texto, anterior })  app.js guarda en su cola; puede devolver
 *     { enCola, confirmadoServidor } (o una promesa de eso) para que el estado sea el real.
 *  env  window (pruebas)
 * Devuelve { actualizar({ encuentro, pos }), render }. Los minutos se acumulan sobre la hora original.
 */
export function montarReencuentro(contenedor, { encuentro, pos = null, alCambiarHora = null, ahora = () => new Date(), env = globalThis } = {}) {
  let base = encuentro ? { ...encuentro } : null, actual = base, acumulado = 0, estado = null, giro = null, brujulaActiva = false;
  const hayBrujula = () => typeof env.DeviceOrientationEvent !== 'undefined';
  const posicion = () => typeof pos === 'function' ? pos() : pos;
  const render = () => {
    const rb = actual?.lugar ? rumbo(posicion(), actual.lugar, { ahora: ahora() }) : null;
    contenedor.innerHTML = reencuentroHTML({ encuentro: actual, estado, rumbo: rb, brujula: { disponible: hayBrujula(), activa: brujulaActiva, giro: rb ? giroFlecha(rb.grados, giro) : null }, ahora: ahora() });
  };
  const escuchar = () => {
    const al = e => {
      const h = Number.isFinite(e.webkitCompassHeading) ? e.webkitCompassHeading : (e.absolute && Number.isFinite(e.alpha) ? (360 - e.alpha) % 360 : null);
      if (h == null) return; giro = h; render();
    };
    env.addEventListener?.('deviceorientationabsolute', al, true); env.addEventListener?.('deviceorientation', al, true);
    brujulaActiva = true; render();
  };
  // Estado confirmado = lo último que el escritor aceptó (o la hora original). Un rechazo vuelve a él.
  let seq = 0, ultimaConfirmada = 0, confirmada = { base, actual: base, acumulado: 0 };
  const tarde = async minutos => {
    if (!base) return;
    const total = acumulado + minutos, r = mensajeTarde({ minutos: total, encuentro: base, idioma: tr('en', 'es') });
    if (!r) return;
    const mi = ++seq, anterior = actual;
    acumulado = total; actual = { ...base, ...r.hora_nueva };
    const compartiendo = compartirAviso(r.texto, env); // se invoca ya, dentro del toque
    let res = null, rechazado = false;
    if (alCambiarHora) {
      try { res = await alCambiarHora({ ...r.hora_nueva, minutos: total, texto: r.texto, anterior }); if (res === false || res?.ok === false) rechazado = true; }
      catch { rechazado = true; }
    }
    const via = await compartiendo;
    if (!rechazado && alCambiarHora && mi > ultimaConfirmada) { ultimaConfirmada = mi; confirmada = { base, actual: { ...base, ...r.hora_nueva }, acumulado: total, estado: null }; }
    if (mi !== seq) return; // llegó otra propuesta: esta respuesta ya no pinta el estado de la nueva
    if (rechazado) {
      // La hora y los minutos vuelven a lo último confirmado; el aviso compartido (si lo hubo) no cambia que el plan no se movió.
      if (confirmada.base === base) { actual = confirmada.actual; acumulado = confirmada.acumulado; } else { actual = base; acumulado = 0; }
      estado = 'rechazado';
    } else if (!alCambiarHora && !via) {
      actual = anterior; acumulado = total - minutos; estado = 'sin_guardar'; // sin escritor y sin compartir no pasó nada
    } else {
      estado = estadoAviso({ enCola: !!alCambiarHora && (res == null || !!res.enCola), confirmadoServidor: !!res?.confirmadoServidor, compartido: !!via });
    }
    render();
  };
  contenedor.addEventListener('click', async e => {
    const b = e.target?.closest?.('[data-re]'); if (!b) return;
    if (b.dataset.re === 'tarde') await tarde(+b.dataset.min);
    else if (b.dataset.re === 'brujula') {
      try {
        const D = env.DeviceOrientationEvent;
        if (D && typeof D.requestPermission === 'function') { if ((await D.requestPermission()) !== 'granted') return; } // iOS: solo dentro del toque
        escuchar();
      } catch { }
    }
  });
  render();
  return { render, actualizar: o => { if (o?.encuentro) { base = { ...o.encuentro }; actual = base; acumulado = 0; estado = null; seq++; confirmada = { base, actual: base, acumulado: 0 }; } if (o && 'pos' in o) pos = o.pos; render(); } };
}
