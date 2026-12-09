// Itinerario en el servidor: la fila única de public.viaje (inicio, fin, ciudad_dia, ciudad_noche, tramos). Nada del viaje va escrito en el código.
// leerViaje(sb) usa el cliente de service_role de la función. Devuelve la fila normalizada o null si no hay fila o no es válida.
// Un error de lectura se lanza: es distinto de «no hay viaje cargado».
const FECHA = /^(\d{4})-(\d{2})-(\d{2})/;
const objeto = x => (typeof x === 'string' ? (() => { try { return JSON.parse(x); } catch { return null; } })() : x);
export function normalizarViaje(fila) {
  if (!fila) return null;
  const a = FECHA.exec(String(fila.inicio ?? '')), b = FECHA.exec(String(fila.fin ?? ''));
  if (!a || !b || a[1] !== b[1] || a[2] !== b[2] || +b[3] < +a[3]) return null; // mismo mes, como web/reglas.js configurarFechas
  const dia = objeto(fila.ciudad_dia), noche = objeto(fila.ciudad_noche), tramos = objeto(fila.tramos);
  if (!dia || typeof dia !== 'object' || Array.isArray(dia)) return null;
  return {
    inicio: `${a[1]}-${a[2]}-${a[3]}`, fin: `${b[1]}-${b[2]}-${b[3]}`,
    ciudad_dia: dia, ciudad_noche: noche && typeof noche === 'object' && !Array.isArray(noche) ? noche : {}, tramos: Array.isArray(tramos) ? tramos : [],
  };
}
export async function leerViaje(sb) {
  const { data, error } = await sb.from('viaje').select('inicio,fin,ciudad_dia,ciudad_noche,tramos').eq('id', 1).maybeSingle();
  if (error) throw new Error('viaje: ' + error.message);
  return normalizarViaje(data);
}
