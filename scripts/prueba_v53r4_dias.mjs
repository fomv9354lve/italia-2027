// v53 ronda 4: el asistente puede proponer en CUALQUIER día del viaje. `d` es el día del mes (3…18); antes se comparaba con el largo del viaje (16) y se perdían el 17 y el 18.
// Correr: node scripts/prueba_v53r4_dias.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const R = await import('../web/reglas.js'), L = await import('../supabase/functions/agente/logica.js');
R.configurarFechas({ inicio: '2032-05-03', fin: '2032-05-18' });
let n = 0, mal = 0; const ok = (t, f) => { try { f(); n++; console.log('  ✓', t); } catch (e) { mal++; console.log('  ✗', t, '|', String(e.message).split('\n')[0]); } };
const alta = d => ({ tabla: 'plan', d, h: '10:00', quien: 'ambos', txt: 'Paseo', lugar: null, dur_min: 60, fecha: null });
const foto = { viaje: { inicio: '2032-05-03', fin: '2032-05-18', dias: 16 }, dominios: {} };
ok('app: pasan los 16 días del viaje, del 3 al 18', () => { for (let d = 3; d <= 18; d++) assert.equal(R.cambiosPermitidos('agrega un paseo', [alta(d)], R.DIAS).length, 1, 'día ' + d); });
ok('app: no pasan los días fuera del viaje (1, 2, 19, 31)', () => { for (const d of [1, 2, 19, 31]) assert.equal(R.cambiosPermitidos('agrega un paseo', [alta(d)], R.DIAS).length, 0, 'día ' + d); });
ok('servidor: validarRespuesta conserva el 17 y el 18 y quita el 2 y el 19', () => { const v = L.validarRespuesta({ respuesta: 'Te propongo estos paseos.', cambios: [2, 17, 18, 19].map(alta) }, { foto, texto: 'agrega un paseo', idioma: 'es' }); assert.deepEqual(v.cambios.map(c => c.d), [17, 18], JSON.stringify(v)); });
ok('servidor: sin fechas, o con un viaje que cruza de mes, no inventa la lista', () => { assert.equal(L.diasDeFoto(null), null); assert.equal(L.diasDeFoto({ viaje: { inicio: '2032-05-28', fin: '2032-06-04' } }), null); });
ok('la app pasa la lista de días, no el largo', () => { const a = readFileSync(new URL('../web/app.js', import.meta.url), 'utf8'); assert.doesNotMatch(a, /dias: DIAS\.length \|\| null|cambios, DIAS\.length \|\| null/); });
console.log(`${n} bien, ${mal} fallas`); process.exit(mal ? 1 : 0);
