// Road to 9.0 · vuelta 9b (N14 a N18, estructura de código y dependencias). Correr: node scripts/prueba_p9_vuelta9b.mjs
import { readFileSync } from 'node:fs';
import * as carga from '../web/r9_carga.js';
let n = 0, mal = 0;
const ok = (nombre, c, extra) => { n++; if (!c) { mal++; console.log('  FALLA', nombre, extra ?? ''); } };
const app = readFileSync(new URL('../web/app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../web/r9_s_vuelta3b.css', import.meta.url), 'utf8');
const { DEPENDE_BLOQUE, faltanDeBloque } = carga;

// ---- N18: con `viaje` sin leer no se sabe qué fecha es cada día ----
ok('N18 el alta del asistente en el plan depende de plan y de viaje', DEPENDE_BLOQUE['asistente:alta_plan']?.join() === 'plan,viaje', DEPENDE_BLOQUE['asistente:alta_plan']);
ok('N18 con viaje caído y sin copia, el alta en el plan se bloquea y nombra viaje', faltanDeBloque('asistente:alta_plan', new Set(['viaje']), new Set()).join() === 'viaje');
ok('N18 con viaje caído pero con copia, el alta sigue', faltanDeBloque('asistente:alta_plan', new Set(['viaje']), new Set(['viaje'])).length === 0);
ok('N18 el alta de tareas no depende de viaje', DEPENDE_BLOQUE['asistente:alta_tareas']?.join() === 'tareas');
ok('N18 la tarjeta del asistente no pinta una fecha si `viaje` no cargó', /const tarjetaCambio = [^\n]*<small>\$\{sinCargaDe\('asistente:fecha'\)\.length \? tr\(`Day \$\{c\.d \|\| DIA\} · date not loaded`, `Día \$\{c\.d \|\| DIA\} · fecha sin cargar`\) : diaMes\(c\.d \|\| DIA\)\}<\/small>/.test(app));
ok('N18 el antes y después de la propuesta tampoco pinta fecha sin `viaje`', /function lineasPropuesta\(c\) \{\n[^\n]*\n  const despues = c\.tabla === 'plan' \? \[sinCargaDe\('asistente:fecha'\)\.length \? /.test(app));
ok('N7/N18 guardarCambioAs conserva la guarda como primera instrucción y la revalidación literal', /async function guardarCambioAs\(c(?:, lote = null)?\) \{\n  [^\n]*\n  const sinLeer = sinCargaDe\(c\.tabla === 'plan' \? 'asistente:alta_plan' : 'asistente:alta_tareas'\);/.test(app) && app.includes('revalidarPropuesta(c, E, c._rev)'));

// ---- N10: el aviso de tiempo no se pliega por la barra «Servidor no disponible» ----
ok('N10 encajarAvisos resta la barra de servidor (fija: relleno del cuerpo; en el flujo: su altura)', /const altoOffline = \(\) => \{ const o = \$\('#offline'\);/.test(app) && /altoCarga\(\) - altoOffline\(\) <=/.test(app));

// ---- CSS: todo cambio de zoom va en consultas de ancho que no alcanzan 360 px ----
const bloque = css.slice(css.indexOf('/* s_vuelta9b (N16)'));
const media = [...bloque.matchAll(/@media \(max-width:(\d+)px\)/g)].map(m => +m[1]);
ok('N14 a N17 y P3: las consultas nuevas son de 340 px o menos', media.length >= 7 && media.every(x => x <= 340), media);
const fuera = bloque.replace(/@media \(max-width:\d+px\)\s*\{[\s\S]*?\n\}\n/g, '').replace(/\/\*[\s\S]*?\*\//g, '').trim();
ok('N14 a N17: no hay ninguna regla nueva fuera de una consulta de ancho', fuera === '', fuera.slice(0, 200));
ok('N14 la línea de edición baja a la fila 3 de la cabecera a 260 px o menos', /html body header \.edicion\{grid-row:3\}/.test(css));
ok('N16 de 261 a 340 px la barra entra al flujo mientras está visible', /@media \(max-width:340px\)\{[^}]*\}\s*[\s\S]*html body header #offline\.sinsenal:not\(\[hidden\]\)\{position:static/.test(bloque));
ok('P3 «Reintentar» de la barra ya no baja de 44 px', !/r9-reintentar-barra\{min-height:36px/.test(css));
ok('P3 las horas del Día no se parten', /\.paso \.h,\.pasox \.h\{white-space:nowrap\}/.test(css));
ok('P3 «Saltar al contenido» queda a 400 px fuera de pantalla', /\.salto\{top:-400px\}/.test(css));
console.log(mal ? `FALLAN ${mal} de ${n}` : `ok ${n} pruebas`);
process.exit(mal ? 1 : 0);
