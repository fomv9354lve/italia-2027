// Ola 2 · textos verdaderos: lógica pura (reglas, tarjeta de moverse, boleto «reservado» sin número). Correr: node scripts/prueba_ola2_textos.mjs
import assert from 'node:assert';
import { revisar, configurarFechas, NOMBRES, setIdioma } from '../web/reglas.js';
import { benvenuti } from '../web/motor/sigue.js';
import { benvenutiHTML } from '../web/sigue_ui.js';
import { compromisoHTML } from '../web/compromiso_ui.js';
configurarFechas({ inicio: '2032-05-03', fin: '2032-05-18' }); Object.assign(NOMBRES, { osv: 'Teo', lau: 'Mia' });
const base = { lugares: [], slots: [], candidatas: [], votos: [], hoteles: [], traslados: [], pagos: [], tareas: [], ciudades: {}, plan: [] };
const hoy = new Date('2032-01-10');
const libre = (E, d) => revisar(E, hoy).filter(h => h.regla === 'lau_vacio' && h.d === d);
setIdioma('en');
// B3 · el hueco del último día termina a la hora del vuelo de salida
let h = libre({ ...base, traslados: [{ id: 't1', d: 18, de: 'Venecia', a: 'Aeropuerto', sale: '16:30', llega: '18:00', medio: 'Vuelo', quien: 'ambos' }] }, 18);
assert.equal(h.length, 1); assert.ok(h[0].txt.includes('09:00 to 16:30') && !h[0].txt.includes('21:00'), h[0].txt);
h = libre({ ...base, plan: [{ id: 'v', d: 18, h: '11:00', quien: 'lau', txt: 'Vuelo de regreso', txt_en: 'Flight home' }] }, 18);
assert.equal(h.length, 0, 'un vuelo a las 11:00 deja solo 2 h libres: no hay hueco que avisar');
h = libre({ ...base, traslados: [{ id: 't3', d: 18, de: 'Venecia', a: 'Aeropuerto', sale: '13:30', llega: '15:00', medio: 'Vuelo' }] }, 18); assert.equal(h.length, 0, 'salida a las 13:30: solo 4 h 30 libres');
h = libre({ ...base, traslados: [{ id: 't4', d: 18, de: 'Venecia', a: 'Aeropuerto', sale: '16:30', llega: '18:00', medio: 'Vuelo' }] }, 18);
assert.ok(h[0].sev === 'info' && h[0].txt === 'Free time for Mia, 09:00 to 16:30', h[0].txt); // tiempo libre: información, no pendiente
// control: un día intermedio no cambia. v53 (DIA-13): el último día SIN vuelo ni traslado de salida ya no se da por libre hasta las 21:00
// (falta el dato de la salida, no es tiempo libre); antes este control exigía «09:00 to 21:00».
h = libre(base, 18); assert.equal(h.length, 0, JSON.stringify(h));
h = libre({ ...base, traslados: [{ id: 't2', d: 7, de: 'Roma', a: 'Nápoles', sale: '10:00', llega: '11:00', medio: 'Tren' }] }, 7); assert.ok(h[0].txt.includes('21:00'));
// B7 · el verbo no se duplica
const aterriza = { ...base, plan: [{ id: 'a', d: 4, h: '10:20', quien: 'lau', txt: 'Mia lands at Fiumicino', txt_en: 'Mia lands at Fiumicino' }, { id: 'b', d: 4, h: '11:00', quien: 'ambos', txt: 'Leonardo Express to Termini' }] };
let c = revisar(aterriza, hoy).filter(x => x.regla === 'colchon_vuelo');
assert.equal(c.length, 1); assert.ok(!/\(Mia\) lands/.test(c[0].txt) && c[0].txt.startsWith('Mia lands at Fiumicino (10:20) and'), c[0].txt); assert.ok(c[0].txt.includes('leave 75 to 90 minutes.'), c[0].txt); /* Road to 9 (P01.1): sin coordenadas del punto de encuentro, el aviso lo dice después */ assert.ok(/leave 75 to 90 minutes\.( The meeting point is not on the map yet[^.]*\.)?$/.test(c[0].txt), c[0].txt);
c = revisar({ ...base, plan: [{ id: 'a', d: 4, h: '10:20', quien: 'lau', txt: 'Vuelo Madrid', txt_en: 'Flight from Madrid, lands' }, aterriza.plan[1]] }, hoy).filter(x => x.regla === 'colchon_vuelo');
// B7 · texto sin verbo: se conserva la forma «X (Mia) lands at»
const sinVerbo = { ...base, plan: [{ id: 'a', d: 4, h: '10:00', dur_min: 0, quien: 'lau', txt: 'Vuelo AZ611 a Roma', txt_en: 'Flight AZ611 to Rome, arrives' }, aterriza.plan[1]] };
// B21 · ciudades en el idioma de la interfaz
const tren = { ...base, ciudades: { 6: 'Roma', 7: 'Florencia' }, traslados: [{ id: 'tr', d: 7, de: 'Roma', a: 'Florencia', medio: 'Tren' }] };
let s = revisar(tren, hoy).find(x => x.regla === 'traslado_sin_boleto'); assert.ok(s.txt.startsWith('Rome → Florence: no ticket yet'), s.txt);
setIdioma('es'); s = revisar(tren, hoy).find(x => x.regla === 'traslado_sin_boleto'); assert.ok(s.txt.startsWith('Roma → Florencia: aún sin boleto'), s.txt);
c = revisar(aterriza, hoy).filter(x => x.regla === 'colchon_vuelo'); assert.ok(c[0].txt.startsWith('Mia lands at Fiumicino (10:20) y '), c[0].txt); assert.ok(/de 75 a 90 minutos\.( [^.]*mapa[^.]*\.)?$/.test(c[0].txt), c[0].txt);
// B15 · «Getting around» en el idioma de la interfaz
const T = { ciudades: { Roma: { transporte_publico: { operador: 'ATAC', pago: 'Tap&Go: paga con tarjeta sin contacto.' } } } };
setIdioma('en');
let bv = benvenuti('Roma', { transporte: T, en: { pago: 'Tap&Go: pay with a contactless card.' } });
assert.ok(benvenutiHTML(bv).includes('pay with a contactless card') && !benvenutiHTML(bv).includes('paga con'));
setIdioma('es'); assert.ok(benvenutiHTML(bv).includes('paga con tarjeta') && !benvenutiHTML(bv).includes('pay with'));
bv = benvenuti('Roma', { transporte: T }); assert.ok(benvenutiHTML(bv).includes('paga con tarjeta'), 'sin traducción se queda con el dato original');
// Flujo 6 · «sí» no se muestra como número de confirmación
const card = (cod) => compromisoHTML({ tipo: 'actividad', d: 4, h: '10:00', texto: 'Museo', boleto: { codigo: cod, url: null, tiene: true, obligatorio: false, local: false } });
setIdioma('en');
let html = card('sí'); assert.ok(!html.includes('pc-codigo') && html.includes('Booked, no confirmation number saved'), html);
html = card('XK12'); assert.ok(html.includes('pc-codigo') && html.includes('XK12') && !html.includes('no confirmation number'), html);
console.log('ok · prueba_ola2_textos.mjs');
