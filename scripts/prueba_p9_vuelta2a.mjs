// Road to 9.0 · s_vuelta2a (lógica): A1 (pideNoModificar, app y servidor), T3 (fecha escrita en la tarea). Correr: node scripts/prueba_p9_vuelta2a.mjs
import { chk, fin } from './r9/chk.mjs';
import { pideNoModificar, cambiosPermitidos, SIN_ESCRIBIR, vincularTareas, contarFalta, revisar, configurarFechas, NOMBRES, setIdioma } from '../web/reglas.js';
import * as srv from '../supabase/functions/agente/logica.js';
configurarFechas({ inicio: '2032-05-03', fin: '2032-05-18' }); Object.assign(NOMBRES, { osv: 'Teo', lau: 'Mia' }); setIdioma('en');

// A1: frases que piden NO modificar (las dos primeras listas del documento más parientes) y frases que sí piden un cambio.
const NO_MODIFICAR = [
  'No quiero que modifiques nada', 'no quiero que cambies el plan', 'sin hacer cambios', 'Sin hacer ningún cambio, dime qué hay el lunes', 'no vayas a agregar nada',
  'No lo muevas', 'no la cambies', 'nada de modificaciones', 'No hagas cambios', 'No realices ningún cambio', 'Déjalo como está', 'Deja mi plan como está, solo dime qué falta',
  'No modifiques nada', 'No cambies nada', 'no toques el itinerario', 'Solo consulta', 'sin modificar el plan',
  "don't make any changes", 'do not make changes', 'Please do not alter anything', 'without making any changes', "Don't change my plan", 'do not modify anything',
  'Leave my plan as is', "I don't want you to change anything", "I don't want you to make any changes", 'never edit anything', 'read only please', 'no changes, just tell me', "don't even touch it",
];
const SI_CAMBIAR = [
  'no olvides agregar la cena del lunes', 'No olvides agregar una reserva a las 8', 'agrega una cena y no te olvides de reservar', 'no crees que conviene agregar un museo el martes',
  'no quiero perder el tren, agrega una alarma', 'no necesito cambiar de hotel, agrega una cena en Roma', 'No hay problema, agrega el museo a las 10',
  "don't forget to add dinner at 8", 'please do not forget to add the museum', "I don't want to miss the train: add a reminder", 'add dinner and leave the rest as is',
  'Agrega una cena y deja lo demás como está', 'cambia la cena a las 9', 'move the museum to Tuesday', 'añade un museo el martes', 'sin prisa, agrega una cena',
];
for (const f of NO_MODIFICAR) chk('A1', `la app reconoce «${f}»`, pideNoModificar(f) === true, f);
for (const f of NO_MODIFICAR) chk('A1', `el servidor reconoce «${f}»`, srv.pideNoModificar(f) === true, f);
for (const f of SI_CAMBIAR) chk('A1', `sin falso positivo en la app: «${f}»`, pideNoModificar(f) === false, f);
for (const f of SI_CAMBIAR) chk('A1', `sin falso positivo en el servidor: «${f}»`, srv.pideNoModificar(f) === false, f);
chk('A1', 'la lista de la app y la del servidor son la misma (mismas expresiones, mismo orden)', SIN_ESCRIBIR.length === srv.SIN_ESCRIBIR.length && SIN_ESCRIBIR.every((r, i) => r.source === srv.SIN_ESCRIBIR[i].source && r.flags === srv.SIN_ESCRIBIR[i].flags), `${SIN_ESCRIBIR.length} contra ${srv.SIN_ESCRIBIR.length}`);
chk('A1', 'con «no quiero que modifiques» la app no deja pasar ninguna propuesta', cambiosPermitidos('no quiero que modifiques nada', [{ tabla: 'plan', txt: 'Cena' }]).length === 0 && cambiosPermitidos('agrega una cena', [{ tabla: 'plan', txt: 'Cena' }]).length === 1, '');
chk('A1', 'el servidor corta las propuestas con «sin hacer cambios» (la regla ya no depende solo de la bandera de la app)', srv.filtrarCambios([{ txt: 'x' }], srv.pideNoModificar('sin hacer cambios')).length === 0, '');

// T3: tarea sin fecha estructurada, con la fecha escrita en el texto
const ciudades = {}; for (let d = 3; d <= 18; d++) ciudades[d] = 'Roma';
const vacio = { plan: [], traslados: [], hoteles: [], tareas: [], slots: [], candidatas: [], votos: [], acuerdos: [], ciudades, pagos: [], lugares: [], perfil: [] };
const hoy = new Date('2032-04-01T12:00:00Z');
const plan = [{ id: 'bg', d: 5, h: '10:00', quien: 'ambos', txt: 'Galería Borghese', boleto_obligatorio: true }];
const H = revisar({ ...vacio, plan }, hoy).filter(h => h.regla === 'entrada_sin_reserva');
const caso = (txt, fecha = null, extra = {}) => { const tareas = [{ id: 'k', txt, fecha, ...extra }]; const v = vincularTareas(H, tareas, { plan }); return { u: v.unidos.length, p: v.posibles.length, total: contarFalta(H, tareas, { plan }).total }; };
let r = caso('Comprar entradas Borghese el 5 de mayo');
chk('T3', 'una tarea con «el 5 de mayo» en el texto y sin fecha estructurada se une al aviso exacto (se cuenta una vez)', r.u === 1 && r.p === 0 && r.total === 1, JSON.stringify(r));
r = caso('Comprar entradas Borghese, mar 5'); chk('T3', 'con día de la semana y número («mar 5») también', r.u === 1 && r.total === 1, JSON.stringify(r));
r = caso('Buy Borghese tickets for May 5'); chk('T3', 'en inglés («May 5») también', r.u === 1 && r.total === 1, JSON.stringify(r));
r = caso('Comprar entradas Borghese el 17 de mayo'); chk('T3', 'una fecha escrita distinta sigue como «posible repetido» y se cuenta doble', r.u === 0 && r.p === 1 && r.total === 2, JSON.stringify(r));
r = caso('Comprar entradas Borghese el 5 de junio'); chk('T3', 'el día coincide pero el mes no: sigue siendo dudoso', r.u === 0 && r.p === 1, JSON.stringify(r));
// w_todo_trip (A1): sin ninguna fecha nada contradice a la obligación: misma entidad única = una sola obligación (se dice que la tarea no trae fecha).
r = caso('Comprar entradas Borghese'); chk('T3', 'sin ninguna fecha, con la misma entidad única, se une y se cuenta una vez', r.u === 1 && r.p === 0 && r.total === 1, JSON.stringify(r));
r = caso('Comprar entradas Borghese el 5 de mayo', '2032-05-17'); chk('T3', 'si hay fecha estructurada manda ella sobre el texto', r.u === 0 && r.p === 1, JSON.stringify(r));
fin();
