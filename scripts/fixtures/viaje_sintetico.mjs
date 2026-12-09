// Viaje SINTÉTICO para las pruebas (otro año y otro mes; no es ningún viaje real): lo que en producción sale de la fila única de public.viaje.
// Se arma por tramos [ciudad, noches]: no hay mapa día→ciudad escrito a mano.
import { calendarioDe } from '../../supabase/functions/vigia/logica.js';
const TRAMOS = [['Roma', 4], ['Nápoles', 2], ['Pompeya', 1], ['Florencia', 5], ['Venecia', 4]];
const DIA0 = 3, ANIO = 2029, MES = '09';
const ciudad_dia = {}, ciudad_noche = {};
let d = DIA0;
for (const [c, n] of TRAMOS) for (let i = 0; i < n; i++, d++) { ciudad_dia[d] = c; ciudad_noche[d] = c; }
ciudad_noche[DIA0 + 6] = 'Nápoles'; // la noche del día de Pompeya se duerme en Nápoles
export const VIAJE = { inicio: `${ANIO}-${MES}-0${DIA0}`, fin: `${ANIO}-${MES}-${d - 1}`, ciudad_dia, ciudad_noche, tramos: [] };
export const CAL = calendarioDe(VIAJE);
export const FILA_VIAJE = { id: 1, ...VIAJE };
