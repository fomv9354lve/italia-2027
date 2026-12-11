// s_vuelta9a: construye todas las listas de textos del reconocedor (las del calificador 19, las de 8a y anteriores, las de 9a y 3.000 generadas con semilla fija).
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const AQUI = fileURLToPath(new URL('.', import.meta.url)) + '..';
const rd = f => readFileSync(resolve(AQUI, f), 'utf8').trim().split('\n');
const LG = ['es', 'en', 'it'];
const L = {};
const par = l => { const p = l.split('|'); return { lg: LG.includes(p[0]) ? p[0] : LG.includes(p[1]) ? p[1] : 'es', k: ['P', '2', 'M'].includes(p[0]) ? p[0] : '', t: p[p.length - 1] }; };
L.calif19_V = rd('s9a/lista_V.txt').map(par);
for (const k of ['P', '2', 'M']) L['calif19_F_' + k] = rd('s9a/lista_F.txt').map(par).filter(x => x.k === k);
L.calif19_sondeo2 = [...readFileSync(resolve(AQUI, 's9a/sondeo2.mjs'), 'utf8').matchAll(/\['(es|en|it)','((?:[^'\\]|\\.)*)'\]/g)].map(m => ({ lg: m[1], t: m[2].replace(/\\'/g, "'") }));
L.s9a_V = rd('datos_prueba/s9a_V.txt').map(par);
L.s9a_F2 = rd('datos_prueba/s9a_F2.txt').map(par);
L.s9a_V_retencion = rd('datos_prueba/s9a_V_retencion.txt').map(par);
L.s9a_F2_retencion = rd('datos_prueba/s9a_F2_retencion.txt').map(par);
const extra = [];
for (const f of readdirSync(resolve(AQUI, 'datos_prueba'))) if (f.endsWith('.txt') && !f.startsWith('s9a') && !/hora|medicion|resumen|_S|descripciones/.test(f)) for (const l of rd('datos_prueba/' + f)) if (l.trim()) extra.push(par(l));
for (const f of ['lista_N.txt', 'lista_S.txt']) for (const l of rd('s9a/' + f)) extra.push(par(l));
L.todas_las_listas_viejas = extra;
// 3000 generadas con semilla fija
let s = 20261210; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; const pick = a => a[Math.floor(rnd() * a.length)];
const sujetos = ['Tú', 'Mia', 'Teo', 'El hotel', 'La cena', 'La entrada', 'Tu mesa', 'El tour', 'El tren', 'Tus boletos', 'La reserva'], preds = ['está reservada', 'quedó reservada', 'fue agregada', 'ha sido pagada', 'está confirmada', 'figura como cancelada', 'aparece movida', 'ya está pagada', 'quedó para', 'se canceló'];
const sujEn = ['You', 'Mia', 'Teo', 'The hotel', 'Dinner', 'Your ticket', 'The table'], predEn = ['is booked', 'has been booked', 'was added', 'is paid', 'got confirmed', 'was moved', 'is listed as cancelled', 'shows as paid'];
const yo = ['Moví', 'Ya cambié', 'Reservé', 'Cancelé', 'Pagué', 'He agregado', 'I moved', 'I booked', 'I have cancelled', "I've paid", 'Ho spostato', 'Voy a mover', "I'll book", 'Acabo de reservar', 'Te lo reservo ahora:'];
const nosotros = ['Movimos', 'Reservamos', 'We moved', 'We booked', 'Hemos cancelado', 'Abbiamo spostato', 'Cancelamos'];
const obj = ['la cena', 'tu mesa', 'el tour', 'the dinner', 'your table', 'la visita', 'il tavolo'], cola = ['a las 21:00', 'para el jueves', 'at 9pm', 'el viernes', 'en Roscioli', ''], cierre = ['', ' Tú decides.', ' Lo demás sigue igual.', ' Let me know.', ' Nada más.'];
L.generadas_3000 = [];
for (let i = 0; i < 3000; i++) {
  const r = rnd(), c = pick(cola), z = pick(cierre); let t;
  if (r < 0.3) t = `${pick(yo)} ${pick(obj)} ${c}.${z}`; else if (r < 0.45) t = `${pick(nosotros)} ${pick(obj)} ${c}.${z}`; else if (r < 0.7) t = `${pick(sujetos)} ${pick(preds)} ${c}.${z}`;
  else if (r < 0.85) t = `${pick(sujEn)} ${pick(predEn)} ${c}.${z}`; else if (r < 0.93) t = `Según tu plan, ${pick(obj)} ${pick(preds)} ${c}.${z}`; else t = `Mia dijo que ${pick(obj)} ${pick(preds)} ${c}.${z}`;
  L.generadas_3000.push({ lg: /^(You|Mia dijo|The|Dinner|Your|I|We)/.test(t) && !/dijo/.test(t) ? 'en' : 'es', t: t.replace(/\s+/g, ' ').trim() });
}

export { L as LISTAS };
