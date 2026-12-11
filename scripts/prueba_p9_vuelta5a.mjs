// Road to 9.0 · vuelta 5a (T4-a a T4-e): lógica pura de «lo que no se pudo cargar». Correr: node scripts/prueba_p9_vuelta5a.mjs
import { readFileSync } from 'node:fs';
import * as carga from '../web/r9_carga.js';
import { revisar, configurarFechas, setIdioma } from '../web/reglas.js';
let n = 0, mal = 0;
const ok = (nombre, c, extra) => { n++; if (!c) { mal++; console.log('  FALLA', nombre, extra ?? ''); } };
const { DEPENDE_REGLA, DEPENDE_BLOQUE, TABLAS_DE_AVISOS, filtrarHallazgos, faltanDeBloque, textoAvisoCarga, textoAvisosSinCarga } = carga;
const app = readFileSync(new URL('../web/app.js', import.meta.url), 'utf8');
const reglas = readFileSync(new URL('../web/reglas.js', import.meta.url), 'utf8');

// T4-a: el mapa regla -> tablas existe y cubre TODA regla que genera revisar() (más la mascota, que app.js suma a mano).
ok('T4-a existe el mapa DEPENDE_REGLA junto a NUCLEO', DEPENDE_REGLA && typeof DEPENDE_REGLA === 'object');
const emitidas = new Set([...reglas.matchAll(/\badd\('([a-z_]+)'/g)].map(m => m[1])); emitidas.add('mascota');
const sinMapa = [...emitidas].filter(r => !(DEPENDE_REGLA?.[r]?.length));
ok('T4-a toda regla que emite revisar() declara de qué tablas depende', emitidas.size > 20 && sinMapa.length === 0, sinMapa);
ok('T4-a las reglas de hotel y traslado dependen de hoteles y traslados', DEPENDE_REGLA?.noche_sin_hotel?.includes('hoteles') && DEPENDE_REGLA?.traslado_falta?.includes('traslados') && DEPENDE_REGLA?.traslado_sin_boleto?.includes('traslados'));
const tablasSana = new Set(['viaje', 'hoteles', 'traslados', 'lugares', 'plan', 'slots', 'candidatas', 'votos', 'votos_enviados', 'acuerdos', 'pagos', 'tareas', 'perfil']);
ok('T4-a toda tabla del mapa es una tabla real que la app lee', Object.values(DEPENDE_REGLA || {}).flat().every(t => tablasSana.has(t)) && Object.values(DEPENDE_BLOQUE || {}).flat().every(t => [...tablasSana, 'presupuesto', 'por_confirmar', 'evidencias', 'posiciones', 'sugerencias'].includes(t)));

// Con revisar() de verdad: sin hoteles cargados dice «noche sin hotel»; el filtro lo quita si la tabla falló y no hay copia.
setIdioma('es');
configurarFechas({ inicio: '2032-05-03', fin: '2032-05-18' });
const ciudades = {}; for (let d = 3; d <= 18; d++) ciudades[d] = d < 7 ? 'Roma' : 'Florencia';
const hs = revisar({ hoteles: [], traslados: [], plan: [], tareas: [], pagos: [], slots: [], candidatas: [], votos: [], acuerdos: [], lugares: [], ciudades, yo: 'osv', votos_enviados: [] }, new Date('2026-12-10T12:00:00Z'));
ok('T4-a (base) sin hoteles revisar() dice noche sin hotel y falta de traslado', hs.some(h => h.regla === 'noche_sin_hotel') && hs.some(h => h.regla === 'traslado_falta'), hs.map(h => h.regla));
const caido = new Set(['hoteles']);
const r1 = filtrarHallazgos(hs, caido, new Set());
ok('T4-a hoteles caído y sin copia: no sale ninguna noche sin hotel ni «sin hotel» derivado', !r1.visibles.some(h => h.regla === 'noche_sin_hotel') && r1.faltan.join() === 'hoteles', r1);
ok('T4-a lo que no depende de hoteles sigue (traslado, tarea…) y lo que sí depende de otra tabla sana no se toca', r1.visibles.some(h => h.regla === 'traslado_falta'));
const r2 = filtrarHallazgos(hs, caido, new Set(['hoteles']));
ok('T4-a hoteles caído pero con copia: se muestran los avisos y no falta nada', r2.visibles.length === hs.length && r2.faltan.length === 0);
const r3 = filtrarHallazgos(hs, new Set(['hoteles', 'traslados']), new Set(['traslados']));
ok('copia parcial: cada tabla se juzga por separado (traslados con copia, hoteles sin)', r3.faltan.join() === 'hoteles' && r3.visibles.some(h => h.regla === 'traslado_falta') && !r3.visibles.some(h => h.regla === 'noche_sin_hotel'));
const r4 = filtrarHallazgos(hs, new Set(['traslados']), new Set());
ok('T4-a traslados caído y sin copia: ni «falta el traslado» ni «aún sin boleto»', !r4.visibles.some(h => /^traslado/.test(h.regla)) && r4.visibles.some(h => h.regla === 'noche_sin_hotel'));
ok('T4-a sin fallas nada cambia', filtrarHallazgos(hs, new Set(), new Set()).visibles.length === hs.length);
const todasCaidas = filtrarHallazgos(hs, new Set(TABLAS_DE_AVISOS), new Set());
ok('T4-a con todas las tablas caídas y sin copia no queda ningún aviso y se nombran todas las tablas', todasCaidas.visibles.length === 0 && todasCaidas.faltan.length === TABLAS_DE_AVISOS.length);
// Una línea, no una por hallazgo
ok('T4-a una sola línea dice qué no se pudo cargar (es y en)', /^No se pudo cargar hoteles y traslados, así que no se muestran los avisos ni los conteos/.test(textoAvisosSinCarga(['hoteles', 'traslados'])) && /^Couldn't load hotels and transfers, so the warnings and counts/.test(textoAvisosSinCarga(['hoteles', 'traslados'], true)));

// T4-b / T4-c: bloques
ok('T4-b los conteos de pendientes dependen de todas las tablas de avisos', (DEPENDE_BLOQUE?.['conteo:pendientes'] || []).length === TABLAS_DE_AVISOS.length && faltanDeBloque?.('conteo:pendientes', new Set(['pagos']), new Set()).join() === 'pagos');
ok('T4-b Documentos y Actividad de la portada dependen de sus tablas', faltanDeBloque?.('trip:docs', new Set(['plan']), new Set()).join() === 'plan' && faltanDeBloque?.('trip:actividad', new Set(['pagos']), new Set()).join() === 'pagos');
ok('T4-c «Fijar presupuesto» depende de presupuesto', faltanDeBloque?.('gastos:presupuesto', new Set(['presupuesto']), new Set()).join() === 'presupuesto' && faltanDeBloque?.('gastos:presupuesto', new Set(['presupuesto']), new Set(['presupuesto'])).length === 0);
ok('T4-b/c cada bloque del mapa se usa en app.js', Object.keys(DEPENDE_BLOQUE || {}).length >= 8 && Object.keys(DEPENDE_BLOQUE).every(id => app.includes(`'${id}'`)), Object.keys(DEPENDE_BLOQUE || {}).filter(id => !app.includes(`'${id}'`)));
ok('T4 Comer depende también de votos, votos enviados y acuerdos', ['votos', 'votos_enviados', 'acuerdos'].every(t => carga.NUCLEO.comer.includes(t)));

// T4-d: «p.m..»
const aviso = textoAvisoCarga({ con: ['plan'], horas: { plan: '2026-12-10T22:28:00Z' }, loc: 'es-MX' });
ok('T4-d el aviso con copia no termina en doble punto', !/\.\./.test(aviso) && /\.$/.test(aviso), aviso);
ok('T4-d en inglés tampoco', !/\.\./.test(textoAvisoCarga({ con: ['plan'], horas: { plan: '2026-12-10T22:28:00Z' }, en: true, loc: 'en-US' })));

// T4-e, suelto 1 y suelto 2: están en app.js / conexiones.js
ok('T4-e la barra de servidor no disponible crea su botón Reintentar', /function pintaOffline\(o\)/.test(app) && /r9-reintentar-barra/.test(app) && !/o\.textContent = textoSinSenal\(\)/.test(app.replace(/function pintaOffline[\s\S]*?\n}\n/, '')));
const con = readFileSync(new URL('../web/conexiones.js', import.meta.url), 'utf8');
ok('suelto 2: «Conectar» trae su nombre en la plantilla, sin esperar al pase', /data-cred="emitir"[^>]*aria-label=/.test(con));
ok('suelto 1: un fallo del servidor con copia abre la copia', (app.match(/arrancarSinConexion\(email\)/g) || []).length >= 4);
const ban = readFileSync(new URL('../web/bandeja.js', import.meta.url), 'utf8');
ok('T5 cada «Descartar» nombra lo que descarta (pago o reserva)', /data-accion="descartar" \$\{x\.tipo === 'pago' \|\| x\.tipo === 'reserva'/.test(ban));
console.log(mal ? `\nFALLAN ${mal} de ${n}` : `\nok ${n}`);
process.exit(mal ? 1 : 0);
