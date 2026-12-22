// Tarjeta «Próximo compromiso»: recibe proximoCompromiso(...) de motor/compromiso.js y devuelve HTML.
// Sección del hilo (no un modal). Todo dato se escapa; ligas solo https; coordenadas solo numéricas en rango.
import { tr, ciu, nombre, diaLargo } from './reglas.js';
import { irA, webSegura } from './sigue_ui.js';
import { esDiaDelViaje } from './motor/sigue.js';
import { PAQUETE } from './paquete.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const hora = h => HORA.test(h) ? h : '';
const T = (es, en) => tr(en || es, es);
const liga = (href, texto, etiqueta) => href ? `<a href="${esc(href)}" target="_blank" rel="noopener" aria-label="${esc(etiqueta)}">${esc(texto)}</a>` : '';

function boletoHTML(b) {
  if (!b) return '';
  let cuerpo = '';
  const sinNum = /^\s*(s[ií]|yes)\s*$/i.test(b.codigo || ''); // «reservado» sin número: no se muestra «sí» como si fuera un código
  if (b.codigo && !sinNum) cuerpo += `<b class="pc-codigo">${esc(b.codigo)}</b>`;
  const url = webSegura(b.url);
  if (url) cuerpo += liga(url, tr('Open ticket', 'Abrir boleto'), tr('Open ticket (needs a connection)', 'Abrir boleto (necesita red)'));
  let estado;
  if (sinNum) estado = tr('Booked, no confirmation number saved', 'Reservado, sin número de confirmación guardado');
  else if (!b.tiene) estado = b.obligatorio ? tr('Ticket missing', 'Falta el boleto') : tr('No ticket saved', 'Sin boleto guardado');
  else if (b.local) estado = tr('Saved on this phone', 'Guardado en este teléfono');
  else estado = tr('Not confirmed on this phone', 'Sin confirmar que esté en este teléfono');
  const aviso = url && !b.codigo ? `<span>${tr('The link needs a connection.', 'La liga necesita red.')}</span>` : '';
  return `<div class="pc-fila"><small>${tr('Ticket', 'Boleto')}</small>${cuerpo}<span class="pc-estado">${esc(estado)}</span>${aviso}</div>`;
}

const lista = (items) => (items || []).filter(x => x && x.texto).map(x => `<li>${hora(x.h) ? `<b>${esc(x.h)}</b> ` : ''}${esc(T(x.texto, x.texto_en))}</li>`).join('');

/** HTML de la tarjeta. `c` = proximoCompromiso(...); null → ''. */
export function compromisoHTML(c) {
  if (!c || !hora(c.h)) return '';
  const filas = [];
  // «Next commitment · Next» repetía la palabra (LED-042): la actividad se llama actividad, y la que está en curso dice «Ahora».
  const titulo = { reencuentro: tr('You meet again', 'Se ven de nuevo'), traslado: tr('Getting there', 'Traslado'), actividad: tr('Activity', 'Actividad') }[c.tipo] || tr('Activity', 'Actividad');
  const finOtroDia = hora(c.fin) && Number.isInteger(c.fin_d) && c.fin_d !== c.d && esDiaDelViaje(c.fin_d) ? ` (${diaLargo(c.fin_d)})` : '';
  const fin = hora(c.fin) ? ` ${tr('until', 'hasta')} ${c.fin}${finOtroDia}` : '';
  const cuando = `<div class="pc-hora"><b>${esc(c.h)}</b>${esc(fin)}<span>${tr(...PAQUETE.txt.hora_corta)} · ${esc(esDiaDelViaje(c.d) ? diaLargo(c.d) : '')}</span></div>`;
  let que = c.texto ? T(c.texto, c.texto_en) : '';
  if (c.tipo === 'traslado' && c.ruta) {
    const de = c.ruta.de ? ciu(c.ruta.de) : '', a = c.ruta.a ? ciu(c.ruta.a) : '';
    que = [de && a ? `${de} → ${a}` : '', que].filter(Boolean).join(' · ');
  }
  filas.push(`<div class="pc-fila"><b>${esc(que)}</b></div>`);
  const lg = c.lugar;
  if (lg && (lg.nombre || lg.lat != null)) {
    const ir = irA(lg.lat, lg.lng);
    const nom = lg.nombre || tr('Meeting point on the map', 'Punto en el mapa');
    filas.push(`<div class="pc-fila"><small>${c.tipo === 'reencuentro' ? tr('Meeting point', 'Punto de encuentro') : tr('Where', 'Dónde')}</small><b>${esc(nom)}</b>${ir ? liga(ir, tr('Walking directions', 'Cómo llegar a pie'), tr(`Walking directions to ${nom}`, `Cómo llegar a pie a ${nom}`)) : ''}</div>`);
  }
  filas.push(boletoHTML(c.boleto));
  const des = c.en_curso ? c.despues : null;
  if (des && hora(des.h) && des.texto) filas.push(`<div class="pc-fila"><small>${tr('After this', 'Después')}</small><b>${esc(des.h)}${esDiaDelViaje(des.d) && des.d !== c.d ? ` · ${esc(diaLargo(des.d))}` : ''}</b><span>${esc(T(des.texto, des.texto_en))}</span></div>`);
  const en = c.encuentro;
  if (en && hora(en.h)) {
    const cuando = `${en.h}${esDiaDelViaje(en.d) && en.d !== c.d ? ` · ${diaLargo(en.d)}` : ''}`, donde = en.lugar?.nombre ? ` · ${en.lugar.nombre}` : '';
    filas.push(`<div class="pc-fila"><small>${tr('Then you meet again', 'Después se ven')}</small><b>${esc(cuando + donde)}</b>${en.texto ? `<span>${esc(T(en.texto, en.texto_en))}</span>` : ''}</div>`);
  }
  const mio = lista(c.mio), otro = lista(c.otro);
  if (mio || otro) {
    filas.push(`<div class="pc-fila"><small>${tr('Meanwhile', 'Mientras tanto')}</small>${mio ? `<span>${tr('You', 'Tú')}</span><ul>${mio}</ul>` : ''}${otro ? `<span>${esc(nombre(c.otro_quien))}</span><ul>${otro}</ul>` : ''}</div>`);
  }
  return `<section class="compromiso" aria-labelledby="pc-titulo">
<h2 id="pc-titulo">${c.en_curso ? tr('Now', 'Ahora') : `${tr('Next commitment', 'Próximo compromiso')} · ${esc(titulo)}`}</h2>
${cuando}
${filas.join('\n')}
</section>`;
}
