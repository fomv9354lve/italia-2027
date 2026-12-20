// Ola 4 · paquete «recos y textos»: lógica pura. Correr: node scripts/prueba_ola4_recos.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const R = await import('../web/recos.js'), G = await import('../web/reglas.js');
G.configurarFechas({ inicio: '2032-05-03', fin: '2032-05-18' });
let n = 0; const ok = (nombre, f) => { f(); n++; console.log('  ✓', nombre); };
const RECOS = JSON.parse(readFileSync(new URL('../datos/recomendaciones.json', import.meta.url), 'utf8'));

console.log('1. La nota de compatibilidad se reconstruye con lo que se ve');
for (const idioma of ['es', 'en']) ok(`los ${RECOS.length} lugares (${idioma}): con los componentes mostrados y sus pesos se obtiene el total mostrado (±0.05)`, () => {
  G.setIdioma(idioma); let comprobados = 0;
  for (const r of RECOS) {
    const html = R.fichaHTML(r, null, idioma);
    const total = /(?:Card score|Puntaje de la ficha) ([\d.]+)\/3/.exec(html); if (!total) { assert.equal(r.criterios, undefined, r.id); continue; }
    const filas = [...html.matchAll(/<li><span>[^<]*<small class="ficha-peso">\((\d+) %\)<\/small><\/span><span class="barra"[^>]*><i[^>]*><\/i><\/span><b>([\d.]+)<\/b><\/li>/g)].map(m => [+m[1], +m[2]]);
    assert.equal(filas.length, 6, `${r.id}: se muestran los seis criterios con su peso`);
    assert.equal(filas.reduce((a, [w]) => a + w, 0), 100, `${r.id}: los pesos mostrados suman 100`);
    const calc = filas.reduce((a, [w, v]) => a + w * v, 0) / 100;
    assert.ok(Math.abs(calc - +total[1]) <= 0.05 + 1e-9, `${r.id}: ${calc} vs ${total[1]}`); comprobados++;
  }
  assert.ok(comprobados >= 50, 'se comprobaron casi todos: ' + comprobados);
});
ok('Santa Prassede: aparece la décima que se pierde (Foto = 2, con su peso)', () => {
  G.setIdioma('es'); const html = R.fichaHTML(RECOS.find(r => r.id === 'santa-prassede'), null, 'es');
  assert.match(html, /Foto <small class="ficha-peso">\(10 %\)<\/small>/); assert.match(html, /Puntaje de la ficha 2\.9\/3/);
});

console.log('2. Crédito de la foto');
ok('con autor y licencia: «Foto: Autor, Licencia» y enlace a la página', () => {
  G.setIdioma('es'); const c = R.creditoFoto({ foto: 'https://x.it/a.jpg', foto_autor: 'Ana', foto_licencia: 'CC BY 4.0', foto_pagina: 'https://x.it/p' });
  assert.equal(c.mostrar, true); assert.equal(R.creditoHTML(c), '<figcaption>Foto: <a href="https://x.it/p" target="_blank" rel="noopener">Ana</a>, CC BY 4.0</figcaption>');
});
ok('solo autor, solo licencia, sin página: nunca enlace vacío ni comas sueltas', () => {
  G.setIdioma('es'); const base = { foto: 'https://x.it/a.jpg' };
  assert.equal(R.creditoHTML(R.creditoFoto({ ...base, foto_autor: 'Ana' })), '<figcaption>Foto: Ana</figcaption>');
  assert.equal(R.creditoHTML(R.creditoFoto({ ...base, foto_licencia: 'CC0' })), '<figcaption>Foto: CC0</figcaption>');
  assert.equal(R.creditoHTML(R.creditoFoto({ ...base, foto_autor: 'Ana', foto_licencia: 'CC BY 4.0' })), '<figcaption>Foto: Ana, CC BY 4.0</figcaption>');
  assert.equal(R.creditoHTML(R.creditoFoto({ ...base, foto_autor: 'Ana', foto_pagina: 'javascript:1' })), '<figcaption>Foto: Ana</figcaption>');
});
ok('sin nada: no hay línea de crédito; atribución exigida sin autor: no se pinta la foto; dominio público sin autor: sí', () => {
  assert.equal(R.creditoHTML(R.creditoFoto({ foto: 'https://x.it/a.jpg' })), '');
  assert.equal(R.creditoFoto({ foto: 'https://x.it/a.jpg', foto_licencia: 'CC BY-SA 4.0' }).mostrar, false);
  assert.equal(R.creditoFoto({ foto: 'https://x.it/a.jpg', foto_licencia: 'Public domain' }).mostrar, true);
  assert.equal(R.creditoFoto({ foto: null, foto_autor: 'Ana' }).mostrar, false);
  assert.equal(R.creditoFoto({ foto: '', foto_autor: '', foto_licencia: '' }).mostrar, false);
});
ok('con los 55 lugares reales ninguna salida contiene «,,», «: ,» ni enlace vacío', () => {
  for (const r of RECOS) { const h = R.creditoHTML(R.creditoFoto(r)); assert.ok(!/,\s*,|:\s*,|href=""|<a[^>]*><\/a>|,\s*<\/figcaption>/.test(h), r.id + ' ' + h); }
});

console.log('3. «Urgente» solo con fecha límite o consecuencia concreta');
const hoyLejos = new Date('2026-12-10T12:00:00Z'), hoyCerca = new Date('2032-04-28T12:00:00Z');
const h = (regla, sev, d) => ({ regla, sev, d });
ok('el umbral es una constante con nombre', () => assert.equal(G.UMBRAL_URGENTE_DIAS, 14));
ok('a 144 días, un rojo de noche sin hotel o traslado sin planear es «pendiente», no «urgente»', () => {
  for (const regla of ['noche_sin_hotel', 'traslado_falta', 'ancla_sin_decidir']) assert.equal(G.marcaDia([h(regla, 'rojo', 5)], 5, hoyLejos), 'ambar', regla);
});
ok('a 5 días del viaje el mismo rojo sí es urgente', () => assert.equal(G.marcaDia([h('noche_sin_hotel', 'rojo', 5)], 5, hoyCerca), 'rojo'));
ok('justo en el umbral (14 días) es urgente y a 15 no', () => {
  assert.equal(G.marcaDia([h('noche_sin_hotel', 'rojo', 3)], 3, new Date('2032-04-19T12:00:00Z')), 'rojo');
  assert.equal(G.marcaDia([h('noche_sin_hotel', 'rojo', 3)], 3, new Date('2032-04-18T12:00:00Z')), 'ambar');
});
ok('consecuencia concreta es urgente aunque falte mucho: cierre, choque de comidas, entrada con límite, cancelación', () => {
  for (const regla of ['cerrado', 'doble_comida', 'entrada_sin_reserva', 'cancelacion_hotel', 'ancla_sin_reserva']) assert.equal(G.marcaDia([h(regla, 'rojo', 16)], 16, hoyLejos), 'rojo', regla);
});
ok('ámbar queda «pendiente», info y días ajenos no marcan, y un rojo gana a un ámbar', () => {
  assert.equal(G.marcaDia([h('sin_respiro', 'ambar', 5)], 5, hoyLejos), 'ambar');
  assert.equal(G.marcaDia([h('ficha_vieja', 'info', 5)], 5, hoyLejos), '');
  assert.equal(G.marcaDia([h('cerrado', 'rojo', 6)], 5, hoyLejos), '');
  assert.equal(G.marcaDia([h('sin_respiro', 'ambar', 5), h('cerrado', 'rojo', 5)], 5, hoyLejos), 'rojo');
  assert.equal(G.marcaDia([], 5, hoyLejos), '');
});
ok('con 16 días de noche sin hotel, a 144 días ninguno es urgente (antes 15 de 16)', () => {
  const hs = G.DIAS.slice(0, -1).map(d => h('noche_sin_hotel', 'rojo', d));
  assert.equal(G.DIAS.filter(d => G.marcaDia(hs, d, hoyLejos) === 'rojo').length, 0);
  assert.equal(G.DIAS.filter(d => G.marcaDia(hs, d, hoyLejos) === 'ambar').length, G.DIAS.length - 1);
});

console.log('4. Fecha escrita a mano en una tarea');
ok('diaEscritoEnTarea lee «lun 17» y «Mon 17» y nada más', () => {
  assert.equal(G.diaEscritoEnTarea('Bienal de Arquitectura, lun 17'), 17); assert.equal(G.diaEscritoEnTarea('Biennale, Mon 17'), 17);
  for (const [x, d] of [['Cita el martes 4', 4], ['Uffizi mar 11, Academia mié 12', 11], ['Visita, Wednesday 12', 12], ['Dom. 16', 16], ['sáb 15', 15]]) assert.equal(G.diaEscritoEnTarea(x), d, x);
  for (const x of ['Revisar ETIAS en marzo 3', 'miembros 2', 'sunset 7', 'comprar antes del vie 2 de abril', 'pagar el lun 5 de abril', 'due Fri 2 April', 'marcar 12 boletos']) assert.equal(G.diaEscritoEnTarea(x), null, x);
  assert.equal(G.diaEscritoEnTarea('Reservar cena'), null); assert.equal(G.diaEscritoEnTarea('Comprar 3 boletos'), null); assert.equal(G.diaEscritoEnTarea(null), null);
});

console.log('5. Texto de cierre en el idioma elegido');
ok('cierra sin cierra_txt sale en el idioma de la interfaz; una frase libre se deja tal cual', () => {
  assert.equal(R.cierraTexto({ cierra: 'Lunes' }, 'en'), 'Mondays'); assert.equal(R.cierraTexto({ cierra: 'Domingo' }, 'en'), 'Sundays');
  assert.equal(R.cierraTexto({ cierra: 'Mondays and Wednesdays' }, 'es'), 'lunes y miércoles');
  assert.equal(R.cierraTexto({ cierra: 'Sunday not listed' }, 'es'), 'Sunday not listed');
  assert.equal(R.cierraTexto({ cierra: 'Tuesdays', cierra_txt: { en: 'Tuesdays', es: 'martes' } }, 'es'), 'martes');
});
console.log(`\n${n} comprobaciones de lógica pura OK`);
