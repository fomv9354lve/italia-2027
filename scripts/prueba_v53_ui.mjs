// v53 · paquete UI. Comprobaciones por texto y de módulos (sin navegador). Correr: node scripts/prueba_v53_ui.mjs
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
const R = new URL('../', import.meta.url), leer = p => readFileSync(new URL(p, R), 'utf8');
let n = 0; const ok = (t, f) => { try { f(); n++; console.log('  ✓ ' + t); } catch (e) { console.error('FALLA: ' + t + '\n' + e.message); process.exitCode = 1; } };
const app = leer('web/app.js'), idx = leer('web/index.html'), sw = leer('web/sw.js'), comer = leer('web/comer.js');
const css = readdirSync(new URL('web/', R)).filter(f => f.endsWith('.css')).map(f => leer('web/' + f)).join('\n');

ok('ASI-08: el botón flotante del asistente ya no existe (HTML, JS ni CSS)', () => {
  for (const t of ['id="fab', 'fabIniciar', '#fab-', '#fab{', "'#fab'", 'fab-foto']) { assert.ok(!idx.includes(t) && !app.includes(t) && !css.includes(t), t); }
  assert.ok(idx.includes('id="hoy"'), '«Hoy» sigue');
});
ok('código muerto de web/motor/: solver, duelos, preferencias, verificador, profundidad y calibrar fuera, y nadie los importa', () => {
  for (const m of ['solver', 'duelos', 'preferencias', 'verificador', 'profundidad', 'calibrar']) {
    assert.ok(!existsSync(new URL(`web/motor/${m}.js`, R)), m);
    assert.ok(!sw.includes(`motor/${m}.js`), 'sw ' + m);
    const vivos = readdirSync(new URL('web/', R), { recursive: true }).filter(f => /\.(m?js)$/.test(f) && !f.includes('vendor'));
    for (const f of vivos) assert.ok(!new RegExp(`['"][./]*(motor/)?${m}\\.js['"]`).test(leer('web/' + f)), `${f} importa ${m}`);
  }
});
ok('DIA-07: el mapa no dibuja rectas punteadas entre pines', () => { assert.ok(!app.includes("line-dasharray") && !app.includes("addSource('r'")); });
ok('UX-01: lo opcional del formulario va en «Más detalles» y la barra de acciones es fija', () => {
  assert.match(app, /<details class="fp-mas"/); assert.match(css, /#dlg-f>\.dos:last-child\{position:sticky/);
  for (const c of ['costo_eur', 'enlace', 'boleto_obligatorio', 'reservado_si', 'compra_antes', 'nota']) assert.ok(app.includes(`name="${c}"`) || app.includes(`campoL('${c}'`), 'campo ' + c);
});
ok('UX-02: la tira de días es una sola parada de tabulador y el foco va al contenido', () => {
  assert.match(app, /tabindex="\$\{d === DIA/); assert.match(app, /ArrowRight: i \+ 1/); assert.match(app, /\$\('#contenido'\)\?\.focus/);
});
ok('UX-04: la ficha no muestra filas «sin dato», banda «sin foto» ni botones deshabilitados «ya está en el día»', () => {
  assert.ok(!app.includes("'No photo'") && !app.includes("Already in the day"));
  assert.ok(!/fila\(tr\('Cost'[^\n]*estadoDato\(false\)/.test(app));
});
ok('UX-03: Eat dice el «sin verificar» una vez y la tarjeta solo las excepciones', () => {
  assert.match(comer, /aviso-sin-verificar/); assert.match(comer, /verificacionHTML\(f, \{ sinHorario: true, soloExcepciones: true \}\)/);
});
ok('ASI-06: el historial del asistente va debajo de los botones (el campo no se mueve)', () => {
  assert.ok(app.indexOf('id="as-t"') < app.indexOf('<div id="as-h">'));
});
console.log(`ok ${n} pruebas`);
