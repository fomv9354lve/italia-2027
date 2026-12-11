// Ola 3 · integridad: una fecha civil ('AAAA-MM-DD') se compara con el DÍA de hoy de quien mira, no con el instante UTC.
// Se corre en tres zonas fijando process.env.TZ antes de crear las fechas. Correr: node scripts/prueba_ola3_integridad.mjs
import assert from 'node:assert';
import { revisar, configurarFechas, NOMBRES, setIdioma } from '../web/reglas.js';
configurarFechas({ inicio: '2032-05-03', fin: '2032-05-18' }); Object.assign(NOMBRES, { osv: 'Teo', lau: 'Mia' }); setIdioma('en');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const R = (extra, hoy) => revisar({ lugares: [], slots: [], candidatas: [], votos: [], hoteles: [], traslados: [], pagos: [], tareas: [], ciudades: {}, plan: [], ...extra }, hoy);
const casos = [
  // [zona, instante, día civil de hoy en esa zona]
  ['America/Monterrey', '2026-12-10T03:00:00Z', '2026-12-09'],  // 21:00 del 9 allá; en UTC ya es el 10
  ['Europe/Rome', '2026-12-09T22:30:00Z', '2026-12-09'],        // 23:30 del 9 allá; en UTC es el 9 y a las 00:00 Roma ya es el 10
  ['UTC', '2026-12-09T12:00:00Z', '2026-12-09'],
];
for (const [tz, inst, dia] of casos) {
  process.env.TZ = tz; const hoy = new Date(inst);
  ok(hoy.toLocaleDateString('sv') === dia, `${tz}: el día local de hoy es ${dia} (salió ${hoy.toLocaleDateString('sv')})`);
  // tarea que vence hoy: no está vencida
  const t = R({ tareas: [{ id: 't1', txt: 'Reservar tren', dueno: 'osv', fecha: dia, hecho: false }] }, hoy).find(h => h.regla === 'tarea');
  ok(t && !/overdue/.test(t.txt) && /in 0 days?/.test(t.txt), `${tz}: una tarea que vence hoy no sale vencida: ${t && t.txt}`);
  // hotel con cancelación gratis hasta mañana: «en 1 día», no «hoy»
  const man = new Date(Date.parse(dia + 'T00:00:00Z') + 864e5).toISOString().slice(0, 10);
  const h = R({ hoteles: [{ id: 'h1', nombre: 'Casa', ciudad: 'Roma', desde: 3, hasta: 5, cancela_hasta: man }] }, hoy).find(x => x.regla === 'cancelacion_hotel');
  ok(h && /in 1 day/.test(h.txt) && !/today/.test(h.txt), `${tz}: la cancelación gratis de mañana dice «en 1 día»: ${h && h.txt}`);
}
console.log(`ok ${n} comprobaciones en 3 zonas`);
